// Bilingual TF-IDF + logistic regression classifier, inference only.
// The model is trained in Python (train_classifier_bilingual.py, scikit-learn);
// model.json holds the exported vocabulary, IDF weights and coefficients.
// This file reproduces scikit-learn's TfidfVectorizer.transform and
// LogisticRegression.predict_proba for that exported model.

export const containsChinese = (text) => /[一-龥]/.test(text);

// Python's \w / \W are Unicode-aware; these are the JS equivalents.
const WORD = /[\p{L}\p{N}_]+/gu;
const isPunctOrSpace = (t) => /^(?:\s|[^\p{L}\p{N}_])+$/u.test(t);

// Mirrors tokenize_bilingual() in app.py: jieba segmentation for Chinese,
// lowercase passthrough for English. `cut` is jieba's cut(text, hmm=true).
export function tokenizeBilingual(text, cut) {
  if (containsChinese(text)) {
    const tokens = cut(text, true);
    return tokens
      .filter((t) => t.trim() && !isPunctOrSpace(t))
      .map((t) => t.trim())
      .join(" ")
      .toLowerCase();
  }
  return text.toLowerCase();
}

export class Classifier {
  constructor(model) {
    this.index = new Map(model.terms.map((t, i) => [t, i]));
    this.idf = model.idf;
    this.coef = model.coef;
    this.intercept = model.intercept;
  }

  // scikit-learn TfidfVectorizer(ngram_range=(1,2), sublinear_tf=True, norm="l2")
  vectorize(doc) {
    const words = doc.toLowerCase().match(WORD) || [];
    const counts = new Map();
    const add = (term) => {
      const i = this.index.get(term);
      if (i !== undefined) counts.set(i, (counts.get(i) || 0) + 1);
    };
    for (let k = 0; k < words.length; k++) {
      add(words[k]);
      if (k + 1 < words.length) add(words[k] + " " + words[k + 1]);
    }
    const vec = new Map();
    let norm = 0;
    for (const [i, tf] of counts) {
      const v = (1 + Math.log(tf)) * this.idf[i];
      vec.set(i, v);
      norm += v * v;
    }
    norm = Math.sqrt(norm);
    if (norm > 0) for (const [i, v] of vec) vec.set(i, v / norm);
    return vec;
  }

  // Probability that the clause is defective (class 1).
  predictProba(doc) {
    let z = this.intercept;
    for (const [i, v] of this.vectorize(doc)) z += this.coef[i] * v;
    return 1 / (1 + Math.exp(-z));
  }
}
