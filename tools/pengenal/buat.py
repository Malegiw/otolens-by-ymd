"""Membuat berkas pengenal model untuk docs/assets dari bobot OpenCLIP.

Jalankan dari folder repo sesudah menambah model di katalog.json:

  pip install numpy onnx onnxruntime regex
  python tools/pengenal/buat.py <folder kerja> [--gambar]

Folder kerja harus berisi dua berkas unduhan resmi:
  vit_b_16-laion400m_e32-55e67d44.pt   github.com/mlfoundations/open_clip/releases/tag/v0.2-weights
  bpe_simple_vocab_16e6.txt.gz         folder src/open_clip di repo yang sama

Tanpa --gambar hanya kenal.bin dan kenal.json yang ditulis ulang. Itu cukup untuk menambah model baru.
"""
import collections, gzip, hashlib, json, pickle, struct, sys
from pathlib import Path
import numpy as np, onnx, onnxruntime as ort, regex as re
from onnx import helper as h, numpy_helper as nh, TensorProto as P

HERE = Path(__file__).parent; DOCS = HERE.parent.parent / 'docs'
WEIGHT = 'vit_b_16-laion400m_e32-55e67d44.pt'; VOCAB = 'bpe_simple_vocab_16e6.txt.gz'
PROMPTS = ['a photo of a {}.', 'a photo of the {}.', 'a photo of my new {}.', 'a photo of my old {}.', 'rear view of a {}.', 'the back of a {}.',
  'front view of a {}.', 'side view of a {}.', 'a {} on the street in Indonesia.', 'a {} parked in a parking lot.', '{} bekas', 'jual {} bekas', 'harga {}',
  '{} review', '{} rear view', '{} tampak belakang', '{} parked in a parking lot', '{} badge on the tailgate', 'a {} seen from behind on the road']
LEN = 24                      # semua kalimat di atas lebih pendek dari 24 token
STEP, CHUNK = .012, 16_000_000

# --- membaca berkas .pt lama tanpa PyTorch, hanya tensor dan wadah biasa yang diizinkan
TYPES = {'FloatStorage': np.float32, 'HalfStorage': np.float16, 'LongStorage': np.int64}
class Store:
    def __init__(self, dtype): self.dtype, self.data = dtype, None
def tensor(store, offset, size, stride, *_): return (store, offset, size, stride)
class Reader(pickle.Unpickler):
    def find_class(self, module, name):
        if (module, name) == ('torch._utils', '_rebuild_tensor_v2'): return tensor
        if (module, name) == ('torch._utils', '_rebuild_parameter'): return lambda data, *_: data
        if (module, name) == ('collections', 'OrderedDict'): return collections.OrderedDict
        if module == 'torch' and name in TYPES: return TYPES[name]
        raise pickle.UnpicklingError(f'{module}.{name} tidak diizinkan')
    def persistent_load(self, pid): return self.stores.setdefault(pid[2], Store(pid[1]))
def checkpoint(path):
    stores = {}
    with open(path, 'rb') as f:
        def item():
            r = Reader(f); r.stores = stores; return r.load()
        assert item() == 0x1950a86a20f9469cfc6c; item(); item(); state = item(); keys = item()
        for key in keys:
            n = struct.unpack('<q', f.read(8))[0]; s = stores[key]; s.data = np.frombuffer(f.read(n * s.dtype().itemsize), s.dtype)
    out = {}
    for name, v in state.get('state_dict', state).items():
        if isinstance(v, tuple):
            s, offset, size, stride = v; z = s.dtype().itemsize
            out[name.removeprefix('module.')] = np.lib.stride_tricks.as_strided(s.data[offset:], size, [x * z for x in stride]).astype(np.float32)
    return out

# --- menyusun graf ONNX untuk bagian gambar atau teks
def graph(s, image):
    nodes, consts = [], []
    def k(a): name = f'c{len(consts)}'; consts.append(nh.from_array(np.asarray(a), name)); return name
    def op(kind, *ins, **kw): name = f'{kind}_{len(nodes)}'; nodes.append(h.make_node(kind, list(ins), [name], name=name, **kw)); return name
    ln = lambda x, p: op('LayerNormalization', x, k(s[p + '.weight']), k(s[p + '.bias']), axis=-1, epsilon=1e-5)
    lin = lambda x, w, b: op('Add', op('MatMul', x, k(w.T)), k(b))
    shape = lambda x, *d: op('Reshape', x, k(np.array(d, np.int64)))
    pre, W, H = ('visual.', 768, 12) if image else ('', 512, 8)
    if image:
        x = op('Conv', 'pixel_values', k(s['visual.conv1.weight']), kernel_shape=[16, 16], strides=[16, 16])
        x = op('Transpose', shape(x, 0, W, -1), perm=[0, 2, 1])
        cls = op('Expand', k(s['visual.class_embedding'].reshape(1, 1, W)), op('Concat', op('Shape', x, start=0, end=1), k(np.array([1, W], np.int64)), axis=0))
        # keep memilih posisi pada kisi 14x14, sehingga bidang kosong di tepi kendaraan tidak ikut dihitung
        x = ln(op('Add', op('Concat', cls, x, axis=1), op('Gather', k(s['visual.positional_embedding'][None]), 'keep', axis=1)), 'visual.ln_pre'); L = -1
    else:
        x = op('Add', op('Gather', k(s['token_embedding.weight']), 'input_ids'), k(s['positional_embedding'][None, :LEN])); L = LEN
        mask = k(np.triu(np.full((LEN, LEN), -1e9, np.float32), 1)[None, None])
    for i in range(12):
        p = f'{pre}transformer.resblocks.{i}.'; y = ln(x, p + 'ln_1'); w, b = s[p + 'attn.in_proj_weight'], s[p + 'attn.in_proj_bias']
        q, key, v = (shape(lin(y, w[j * W:(j + 1) * W], b[j * W:(j + 1) * W]), 0, L, H, W // H) for j in range(3))
        a = op('Mul', op('MatMul', op('Transpose', q, perm=[0, 2, 1, 3]), op('Transpose', key, perm=[0, 2, 3, 1])), k(np.float32((W // H) ** -.5)))
        if not image: a = op('Add', a, mask)
        a = op('MatMul', op('Softmax', a, axis=-1), op('Transpose', v, perm=[0, 2, 1, 3]))
        x = op('Add', x, lin(shape(op('Transpose', a, perm=[0, 2, 1, 3]), 0, L, W), s[p + 'attn.out_proj.weight'], s[p + 'attn.out_proj.bias']))
        y = lin(ln(x, p + 'ln_2'), s[p + 'mlp.c_fc.weight'], s[p + 'mlp.c_fc.bias'])
        y = op('Mul', y, op('Mul', op('Add', op('Erf', op('Div', y, k(np.float32(2 ** .5)))), k(np.float32(1))), k(np.float32(.5))))
        x = op('Add', x, lin(y, s[p + 'mlp.c_proj.weight'], s[p + 'mlp.c_proj.bias']))
    if image: x = op('MatMul', ln(op('Gather', x, k(np.int64(0)), axis=1), 'visual.ln_post'), k(s['visual.proj']))
    else: x = op('MatMul', ln(x, 'ln_final'), k(s['text_projection']))
    out = 'image_embeds' if image else 'tokens'; nodes.append(h.make_node('Identity', [x], [out]))
    given = [h.make_tensor_value_info('pixel_values', P.FLOAT, [1, 3, 'h', 'w']), h.make_tensor_value_info('keep', P.INT64, ['t'])] if image else [h.make_tensor_value_info('input_ids', P.INT64, ['n', LEN])]
    m = h.make_model(h.make_graph(nodes, 'otolens', given, [h.make_tensor_value_info(out, P.FLOAT, [1, 512] if image else ['n', LEN, 512])], consts), opset_imports=[h.make_opsetid('', 17)], ir_version=9)
    onnx.checker.check_model(m); return m

# --- pemotong kata bawaan CLIP
def tokenizer(path):
    bs = [*range(33, 127), *range(161, 173), *range(174, 256)]; cs = bs[:]
    for b in range(256):
        if b not in bs: bs.append(b); cs.append(256 + len(bs) - 189)
    byte = dict(zip(bs, map(chr, cs))); merges = [tuple(m.split()) for m in gzip.open(path).read().decode().split('\n')[1:48895]]
    vocab = list(byte.values()); vocab += [v + '</w>' for v in vocab] + [''.join(m) for m in merges]
    code = {v: i for i, v in enumerate(vocab)}; rank = {m: i for i, m in enumerate(merges)}; start = len(vocab)
    split = re.compile(r"'s|'t|'re|'ve|'m|'ll|'d|[\p{L}]+|[\p{N}]|[^\s\p{L}\p{N}]+", re.I)
    def word(t):
        w = [*t[:-1], t[-1] + '</w>']
        while len(w) > 1:
            best = min(zip(w, w[1:]), key=lambda p: rank.get(p, 1e9))
            if best not in rank: break
            out, i = [], 0
            while i < len(w):
                pair = tuple(w[i:i + 2]) == best; out.append(''.join(w[i:i + 2]) if pair else w[i]); i += 2 if pair else 1
            w = out
        return w
    return lambda text: [start] + [code[b] for t in split.findall(text.lower()) for b in word(''.join(byte[c] for c in t.encode()))] + [start + 1]

unit = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True)
def vectors(state, names, vocab):
    encode = tokenizer(vocab); session = ort.InferenceSession(graph(state, False).SerializeToString()); out = []
    texts = [p.format(n) for n in names for p in PROMPTS]
    for i in range(0, len(texts), 32):
        ids = [encode(t) for t in texts[i:i + 32]]; assert max(map(len, ids)) <= LEN, 'Kalimat terlalu panjang'
        a = np.zeros((len(ids), LEN), np.int64)
        for row, t in zip(a, ids): row[:len(t)] = t
        out.append(session.run(None, {'input_ids': a})[0][np.arange(len(ids)), [len(t) - 1 for t in ids]])
    return unit(unit(np.concatenate(out)).reshape(len(names), len(PROMPTS), 512).mean(1))

def main():
    work = Path(sys.argv[1]); assets = DOCS / 'assets'; assert hashlib.sha256((work / WEIGHT).read_bytes()).hexdigest().startswith('55e67d44')
    state = checkpoint(work / WEIGHT); conf = json.loads((HERE / 'bobot.json').read_text())
    names = [r['name'] for f in ('cars', 'motor', 'katalog') for r in json.loads((DOCS / f'{f}.json').read_text())]
    kinds = [r.get('kind') for f in ('cars', 'motor', 'katalog') for r in json.loads((DOCS / f'{f}.json').read_text())]
    often = {n: 1 for n in conf['sangat_lazim']} | {n: 0 for n in conf['lazim']}; assert not set(often) - set(names)
    v = vectors(state, names, work / VOCAB)
    bias = [0 if kind == 'motor' else STEP * often.get(n, -1) - conf['koreksi'].get(n, 0) for n, kind in zip(names, kinds)]
    np.concatenate([v, np.array(bias, np.float32)[:, None]], 1).astype('<f4').tofile(assets / 'kenal.bin')
    if '--gambar' in sys.argv:
        from onnxruntime.quantization import quantize_dynamic, QuantType
        m = graph(state, True); last = [n.name for n in m.graph.node if n.op_type == 'MatMul'][-1]; full, small = work / 'kenal.onnx', work / 'kenal-int8.onnx'
        onnx.save(m, full); quantize_dynamic(full, small, weight_type=QuantType.QInt8, per_channel=True, op_types_to_quantize=['MatMul'], nodes_to_exclude=[last], extra_options={'MatMulConstBOnly': True}); data = small.read_bytes()
        for old in assets.glob('kenal-*.bin'): old.unlink()
        for i in range(0, len(data), CHUNK): (assets / f'kenal-{i // CHUNK:02d}.bin').write_bytes(data[i:i + CHUNK])
    size = sum(f.stat().st_size for f in assets.glob('kenal-*.bin'))
    (DOCS / 'kenal.json').write_text(json.dumps({'model': 'OpenCLIP ViT-B/16 laion400m_e32, 8 bit', 'ukuran': size, 'nama': names}, ensure_ascii=False, indent=0) + '\n')
    print(len(names), 'model,', size, 'byte')
if __name__ == '__main__': main()
