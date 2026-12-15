import hashlib
import json
import math
import re
from collections import Counter
from pathlib import Path
from urllib.request import urlopen

HOME = Path(__file__).resolve().parents[1]
BOOK = json.loads(Path(__file__).with_name("readings.json").read_text("utf8"))
CACHE = HOME / ".models"
FILES = {
    "model.onnx": (
        "onnx/model_quint8_avx2.onnx",
        "b941bf19f1f1283680f449fa6a7336bb5600bdcd5f84d10ddc5cd72218a0fd21",
    ),
    "tokenizer.json": (
        "tokenizer.json",
        "be50c3628f2bf5bb5e3a7f17b1f74611b2561a3a27eeab05e5aa30f411572037",
    ),
}
URL = "https://huggingface.co/sentence-transformers/all-MiniLM-L6-v2/resolve/1110a243fdf4706b3f48f1d95db1a4f5529b4d41/"
BRIDGES = {
    "smoking": "धूम्रपान|सिगरेट|तंबाकू|সিগারেট|ধূমপান|তামাক|lighting up|cigarette|smok|nicotine|tobacco",
    "alcohol": "शराब|दारू|মদ|অ্যালকোহল|happy hour|booze|alcohol triggers?|triggers?.*alcohol",
    "urge": "शराब की तलब|মদের টান|urge to drink",
    "setback": "फिर पी|दोबारा पी|আবার মদ|slipped|drank again",
    "stress": "तनाव|চাপ|doomscroll|news feed",
    "sleep": "^sleep$|नींद|घुम|ঘুম|सोने",
    "anxiety": "चिंता|घबराहट|উদ্বেগ|দুশ্চিন্তা",
    "family": "भाई|परिवार|बहन|পরিবার|ভাই|বোন|my dad|my mom|my sister|my brother|my sibling",
    "peer": "साथी|পিয়ার|lived experience",
    "care": "outpatient|परामर्श|কাউন্সেলিং",
}
STOP = {
    "about",
    "you",
    "me",
    "my",
    "and",
    "the",
    "what",
    "can",
    "help",
    "this",
    "feel",
    "when",
    "how",
    "could",
    "there",
    "for",
    "with",
    "your",
    "that",
    "want",
    "why",
    "have",
    "get",
    "more",
    "myself",
    "after",
    "like",
}


def words(text):
    return [t for t in re.findall("[a-z]{3,}", text.lower()) if t not in STOP]


def verify(download=False):
    for name, (relative, digest) in FILES.items():
        path = CACHE / name
        if download and not path.exists():
            with urlopen(URL + relative, timeout=120) as response:
                data = response.read(25000001)
            if hashlib.sha256(data).hexdigest() != digest:
                raise ValueError(name + " failed integrity check")
            path.write_bytes(data)
        if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
            raise ValueError(name + " failed integrity check")


class Mini:
    def __init__(self):
        import onnxruntime as ort
        from tokenizers import Tokenizer

        settings = ort.SessionOptions()
        settings.intra_op_num_threads = 2
        self.model = ort.InferenceSession(
            str(CACHE / "model.onnx"), settings, providers=["CPUExecutionProvider"]
        )
        self.tokenizer = Tokenizer.from_file(str(CACHE / "tokenizer.json"))
        self.tokenizer.no_padding()
        self.tokenizer.enable_truncation(max_length=160)

    def vector(self, text):
        import numpy as np

        encoding = self.tokenizer.encode(text)
        tokens = np.asarray([encoding.ids], dtype=np.int64)
        inputs = {
            "input_ids": tokens,
            "attention_mask": np.ones_like(tokens),
            "token_type_ids": np.zeros_like(tokens),
        }
        hidden = self.model.run(
            None, {i.name: inputs[i.name] for i in self.model.get_inputs()}
        )[0]
        avg = hidden[0].mean(axis=0)
        return avg / max(float(np.linalg.norm(avg)), 1e-9)


def passage(row):
    return row["title"] + " " + row["terms"] + " " + row["en"]


INDEX = CACHE / (
    hashlib.sha256(b"unpadded-v1"+json.dumps(BOOK, sort_keys=True).encode()).hexdigest() + ".npy"
)


class Library:
    def __init__(self, dense=True):
        self.model = None
        self.counts = [Counter(words(passage(r))) for r in BOOK]
        self.length = sum(sum(c.values()) for c in self.counts) / len(BOOK)
        self.df = Counter(t for c in self.counts for t in c)
        if dense and INDEX.is_file():
            import numpy as np

            verify()
            self.model = Mini()
            self.matrix = np.load(INDEX, allow_pickle=False)
            if (
                self.matrix.shape != (len(BOOK), 384)
                or not np.isfinite(self.matrix).all()
            ):
                raise ValueError("Rebuild the search index")

    def search(self, text, lang="en", limit=3):
        text = text.lower()[:512]
        if re.search(
            r"gambling|casino|crypto|sports betting|gaming|coffee|caffeine|paper airplane",
            text,
        ):
            return []
        hints = [key for key, rx in BRIDGES.items() if re.search(rx, text)]
        if "smoking" in hints and "alcohol" not in hints and "urge" in hints:
            hints.remove("urge")
        if re.search("[ऀ-৿]", text):
            text = " ".join(r["terms"] for r in BOOK if r["id"] in hints)
        query = set(words(text + " " + " ".join(hints)))
        if not query or not query.intersection(self.df):
            return []
        lexical = []
        for c in self.counts:
            norm = 0.4 + 1.2 * sum(c.values()) / self.length
            lexical.append(
                sum(
                    math.log(1 + (len(BOOK) - self.df[t] + 0.5) / (self.df[t] + 0.5))
                    * 2.6
                    * c[t]
                    / (norm + c[t])
                    for t in query
                    if c[t]
                )
            )
        similarity = (
            self.matrix @ self.model.vector(text) if self.model else [0] * len(BOOK)
        )
        scores = Counter()
        for values, weight, cutoff in [(lexical, 1, 1.0), (similarity, 1.1, 0.36)]:
            for rank, i in enumerate(
                sorted(range(len(BOOK)), key=lambda i: values[i], reverse=True), start=1
            ):
                if values[i] < cutoff:
                    break
                row = BOOK[i]
                if not query.intersection(words(row["terms"])) and lexical[i]<1.4 and row["id"] not in hints:
                    continue
                scores[i] += weight / (rank + 12)
                if row["id"] in hints:
                    scores[i] += 0.05 if row["id"] == "family" else 0.022
        result = []
        for i, _ in scores.most_common():
            row = BOOK[i]
            tobacco = "smoking" in hints
            alcohol = bool(re.search("alcohol|beer|wine|drink|vodka|booze|drank", text))
            if tobacco and not alcohol and row["publisher"] == "NIAAA":
                continue
            if alcohol and not tobacco and row["publisher"] == "Smokefree.gov":
                continue
            if any(r["url"] == row["url"] for r in result):
                continue
            result.append(
                {k: row[k] for k in ["id", "title", "publisher", "url"]}
                | {"summary": row[lang]}
            )
            if len(result) >= limit:
                break
        return result


if __name__ == "__main__":
    import numpy as np

    CACHE.mkdir(exist_ok=True)
    verify(True)
    encoder = Mini()
    np.save(
        INDEX, np.stack([encoder.vector(passage(r)) for r in BOOK]), allow_pickle=False
    )
    print(len(BOOK), "passages indexed")
