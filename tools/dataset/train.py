"""Обучает по одной маленькой сети на каждый момент решения. python3 tools/dataset/train.py <признаки> <куда.json>"""
import base64, glob, json, sys
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from sklearn.metrics import average_precision_score

FEATS, OUT = sys.argv[1:3]
HIDDEN, EPOCHS, BATCH = (40, 20), 14, 512


def load(split, c):
    parts = sorted(glob.glob(f'{FEATS}/{split}-{c}.*.u8'))
    y = np.concatenate([np.fromfile(p, np.uint8) for p in parts]).astype(np.float32)
    return np.concatenate([np.fromfile(p[:-2] + 'f32', np.float32) for p in parts]).reshape(len(y), -1), y


def train(c):
    rng = np.random.default_rng(c)
    x, y = load('train', c); xd, yd = load('dev', c)
    sizes = [x.shape[1], *HIDDEN, 1]
    W = [rng.standard_normal((a, b)).astype(np.float32) * np.sqrt(2 / a) for a, b in zip(sizes, sizes[1:])]
    B = [np.zeros(b, np.float32) for b in sizes[1:]]
    P = W + B; M = [np.zeros_like(p) for p in P]; V = [np.zeros_like(p) for p in P]
    step, total = 0, EPOCHS * (len(y) // BATCH)
    def forward(a):
        acts = [a]
        for i, (w, b) in enumerate(zip(W, B)):
            a = a @ w + b
            if i < len(W) - 1: a = np.maximum(a, 0)
            acts.append(a)
        return acts
    for _ in range(EPOCHS):
        order = rng.permutation(len(y))
        for k in range(0, len(y) - BATCH, BATCH):
            idx = np.sort(order[k:k + BATCH]); acts = forward(x[idx] + rng.normal(0, 0.01, (BATCH, x.shape[1])).astype(np.float32))
            z = np.clip(acts[-1][:, 0], -30, 30); g = ((1 / (1 + np.exp(-z)) - y[idx]) / BATCH)[:, None]
            gw, gb = [], []
            for i in reversed(range(len(W))):
                gw.insert(0, acts[i].T @ g + 1e-5 * W[i]); gb.insert(0, g.sum(0))
                if i: g = (g @ W[i].T) * (acts[i] > 0)
            step += 1; lr = 2e-3 * 0.5 * (1 + np.cos(np.pi * min(1, step / total)))
            for p, gr, m, v in zip(P, gw + gb, M, V):
                m += 0.1 * (gr - m); v += 0.001 * (gr * gr - v)
                p -= lr * (m / (1 - 0.9 ** step)) / (np.sqrt(v / (1 - 0.999 ** step)) + 1e-8)
    s = forward(xd)[-1][:, 0]; p = 1 / (1 + np.exp(-s))
    print(f'шаг {c}: AP {average_precision_score(yd, p):.4f}, пропуск при 0.5 {np.mean(p[yd == 1] < .5):.3%}, ложных {np.mean(p[yd == 0] > .5):.3%}', flush=True)
    enc = lambda a: base64.b64encode(a.astype('<f4').tobytes()).decode()
    return [dict(inputs=w.shape[0], outputs=w.shape[1], weights=enc(w.T), bias=enc(b)) for w, b in zip(W, B)]


if __name__ == '__main__':
    with ProcessPoolExecutor(4) as ex: json.dump(list(ex.map(train, range(4))), open(OUT, 'w'))
