"""
Natural Language Processing (NLP) Service for Plastic Pollution Text Analysis.
Combines:
1. Supervised ML Text Classification (Scikit-learn TF-IDF + LogisticRegression)
2. Rule-Based Keyword, Phrase & Entity Extraction
3. Extractive Summarization & Actionable Recommendations
"""
import re
import time
from collections import Counter
from typing import List, Dict, Tuple

from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.pipeline import Pipeline

from app.schemas import KeywordItem, EntityItem


# Curated training corpus for the 3-class environmental text classifier
_TRAINING_CORPUS: List[Tuple[str, str]] = [
    # Class 1: Plastic Pollution Related
    ("Plastic bottles and food wrappers are scattered along the beach.", "Plastic Pollution Related"),
    ("The drainage area is blocked with plastic bags and disposable waste.", "Plastic Pollution Related"),
    ("Several plastic containers were found floating in the river.", "Plastic Pollution Related"),
    ("The roadside is covered with plastic packaging and waste.", "Plastic Pollution Related"),
    ("The park contains discarded plastic cups, bottles, and food packaging.", "Plastic Pollution Related"),
    ("Broken styrofoam boxes and plastic straws washed up on the shoreline.", "Plastic Pollution Related"),
    ("Single-use plastic cutlery, spoons, and wrappers litter the picnic ground.", "Plastic Pollution Related"),
    ("Microplastics and shredded polyethylene bags were observed near the estuary.", "Plastic Pollution Related"),
    ("Overflowing trash bin spilling PET water bottles and snack wrappers.", "Plastic Pollution Related"),
    ("Abandoned plastic crates and polythene sheets clogged the stormwater canal.", "Plastic Pollution Related"),
    ("Beach cleanup volunteers collected hundreds of plastic bottles and straws.", "Plastic Pollution Related"),
    ("Disposable drink cups and plastic lids accumulated around the lake bank.", "Plastic Pollution Related"),
    ("Plastic food containers and wrapper films are trapped in mangrove roots.", "Plastic Pollution Related"),
    ("Heavy accumulation of styrofoam cups and plastic packaging in the gutter.", "Plastic Pollution Related"),

    # Class 2: Other Environmental Pollution
    ("Thick black smoke is emitting from the factory chimney near the highway.", "Other Environmental Pollution"),
    ("Oil slick and chemical runoff contaminated the industrial creek.", "Other Environmental Pollution"),
    ("Loud construction noise and dust emissions affect the residential area.", "Other Environmental Pollution"),
    ("Untreated sewage and organic sludge are discharging into the river.", "Other Environmental Pollution"),
    ("Air quality deteriorated due to vehicle exhaust and agricultural burning.", "Other Environmental Pollution"),
    ("Rusted metal scrap, glass shards, and electronic waste dumped in the lot.", "Other Environmental Pollution"),
    ("Coal ash and particulate matter settled on nearby vegetation.", "Other Environmental Pollution"),
    ("Agricultural pesticide runoff caused algal bloom in the freshwater pond.", "Other Environmental Pollution"),
    ("Abandoned tires and motor oil barrels were left behind the warehouse.", "Other Environmental Pollution"),
    ("Excessive artificial light and industrial noise disturb nocturnal wildlife.", "Other Environmental Pollution"),

    # Class 3: Not Plastic Pollution Related
    ("The coastal trail was clean and well maintained during our morning walk.", "Not Plastic Pollution Related"),
    ("Students attended a workshop on renewable solar energy and conservation.", "Not Plastic Pollution Related"),
    ("Clear blue skies and calm waves were observed at the bay today.", "Not Plastic Pollution Related"),
    ("The municipal park installed new wooden benches and drinking fountains.", "Not Plastic Pollution Related"),
    ("Quarterly financial report shows steady growth in software services.", "Not Plastic Pollution Related"),
    ("The botanical garden is hosting a weekend photography exhibition.", "Not Plastic Pollution Related"),
    ("Heavy rainfall replenished the reservoir levels after the dry season.", "Not Plastic Pollution Related"),
    ("Local volunteers planted fifty native trees along the community avenue.", "Not Plastic Pollution Related"),
    ("The library extended its evening hours for university exam preparation.", "Not Plastic Pollution Related"),
    ("Marine biologists tagged sea turtles to study seasonal migration patterns.", "Not Plastic Pollution Related"),
]

# Rule-based mapping to supported plastic categories & common terms
PLASTIC_CATEGORY_PATTERNS: Dict[str, List[str]] = {
    "plastic-bottles": ["bottle", "bottles", "water bottle", "pet bottle", "drink bottle"],
    "Plastic-Wrapper": ["wrapper", "wrappers", "packaging", "food packaging", "snack wrapper", "film", "films", "sachet"],
    "PlasticStraw": ["straw", "straws", "drinking straw"],
    "plastic-cup": ["cup", "cups", "drink cup", "disposable cup"],
    "plastic_box": ["box", "boxes", "container", "containers", "clamshell", "crate"],
    "Styrofoam": ["styrofoam", "foam", "polystyrene", "eps"],
    "plastic-spoon": ["spoon", "spoons", "cutlery", "fork", "utensil", "utensils"],
    "Plastic Bags (General)": ["bag", "bags", "polythene", "polyethylene", "sack"],
}

ENVIRONMENT_LOCATIONS = [
    "beach", "river", "drainage", "drain", "canal", "roadside", "park",
    "shoreline", "coast", "coastal", "lake", "pond", "ocean", "sea",
    "street", "highway", "gutter", "estuary", "mangrove", "forest", "stream",
]

POLLUTION_SOURCES = [
    "bin", "trash bin", "dump", "landfill", "factory", "runoff", "litter",
    "picnic", "market", "restaurant", "outflow", "sewage", "drainage", "household",
]

ENVIRONMENTAL_CONDITIONS = [
    "blocked", "clogged", "floating", "scattered", "covered", "contaminated",
    "overflowing", "trapped", "discarded", "abandoned", "accumulated", "polluted",
]

ORGANIZATION_TERMS = [
    "municipality", "municipal", "ngo", "volunteers", "cleanup crew",
    "environmental agency", "city council", "forest department",
]

STOPWORDS = {
    "the", "a", "an", "and", "or", "but", "in", "on", "at", "to", "for", "of",
    "with", "by", "from", "is", "are", "was", "were", "be", "been", "being",
    "this", "that", "these", "those", "it", "its", "as", "into", "along", "near",
    "around", "several", "many", "some", "found", "contains", "there", "their",
}


class PlasticNLPService:
    def __init__(self):
        self.classifier: Pipeline = self._build_and_train_classifier()

    @staticmethod
    def _build_and_train_classifier() -> Pipeline:
        texts = [t for t, _ in _TRAINING_CORPUS]
        labels = [l for _, l in _TRAINING_CORPUS]
        pipeline = Pipeline([
            ("tfidf", TfidfVectorizer(ngram_range=(1, 2), lowercase=True, stop_words="english")),
            ("clf", LogisticRegression(max_iter=1000, C=2.0, random_state=42)),
        ])
        pipeline.fit(texts, labels)
        return pipeline

    def analyze(self, text: str) -> Dict:
        start_t = time.perf_counter()
        cleaned = text.strip()
        tokens = re.findall(r"\b[a-zA-Z][a-zA-Z0-9-]*\b", cleaned)
        lower_text = cleaned.lower()
        lower_tokens = [t.lower() for t in tokens]

        word_count = len(tokens)
        char_count = len(cleaned)

        # 1. ML Text Classification
        pred_label = str(self.classifier.predict([cleaned])[0])
        probs = self.classifier.predict_proba([cleaned])[0]
        pred_conf = round(float(max(probs)), 4)

        # 2. Identify Plastic Waste Categories (Rule-Based)
        identified_categories: List[str] = []
        for cat_name, patterns in PLASTIC_CATEGORY_PATTERNS.items():
            for pat in patterns:
                if re.search(rf"\b{re.escape(pat)}\b", lower_text):
                    if cat_name not in identified_categories:
                        identified_categories.append(cat_name)
                    break

        # If ML predicted Plastic Pollution Related or plastic terms exist, ensure consistency
        if "plastic" in lower_tokens and pred_label == "Not Plastic Pollution Related":
            pred_label = "Plastic Pollution Related"

        # 3. Rule-Based Keyword Extraction & Categorization
        plastic_vocab = {p for pats in PLASTIC_CATEGORY_PATTERNS.values() for p in pats} | {"plastic", "plastics", "microplastic", "microplastics", "waste", "debris", "disposable", "single-use"}
        env_vocab = set(ENVIRONMENT_LOCATIONS)
        action_vocab = set(ENVIRONMENTAL_CONDITIONS) | {"scattered", "floating", "dumped", "littered"}

        meaningful_tokens = [t for t in lower_tokens if t not in STOPWORDS and len(t) > 2]
        freq = Counter(meaningful_tokens)

        keywords: List[KeywordItem] = []
        for word, count in freq.most_common(20):
            if word in plastic_vocab:
                k_cat = "plastic_item"
            elif word in env_vocab:
                k_cat = "environment"
            elif word in action_vocab:
                k_cat = "pollution_action"
            else:
                continue
            keywords.append(KeywordItem(keyword=word, count=count, category=k_cat))

        # Include top general terms if fewer than 5 domain keywords found
        if len(keywords) < 5:
            existing = {k.keyword for k in keywords}
            for word, count in freq.most_common(10):
                if word not in existing:
                    keywords.append(KeywordItem(keyword=word, count=count, category="general"))
                    if len(keywords) >= 8:
                        break

        # 4. Extract Important Pollution-Related Phrases (2-word & 3-word matches)
        phrase_candidates = [
            "plastic bottles", "plastic bottle", "food wrappers", "plastic bags",
            "plastic bag", "plastic containers", "plastic packaging", "plastic cups",
            "plastic straws", "styrofoam", "disposable waste", "drainage area",
            "plastic waste", "single-use plastic", "water bottles", "food packaging",
        ]
        key_phrases = [p for p in phrase_candidates if p in lower_text]

        # 5. Entity Extraction
        entities: List[EntityItem] = []
        seen_ent = set()

        def _add_entities(terms: List[str], ent_type: str):
            for term in terms:
                if re.search(rf"\b{re.escape(term)}\b", lower_text):
                    key = (term.lower(), ent_type)
                    if key not in seen_ent:
                        seen_ent.add(key)
                        entities.append(EntityItem(text=term, entity_type=ent_type))

        _add_entities(ENVIRONMENT_LOCATIONS, "Location")
        _add_entities(list(plastic_vocab), "Waste Material")
        _add_entities(POLLUTION_SOURCES, "Pollution Source")
        _add_entities(ENVIRONMENTAL_CONDITIONS, "Environmental Condition")
        _add_entities(ORGANIZATION_TERMS, "Organization")

        env_contexts = [e.text for e in entities if e.entity_type == "Location"]

        # 6. Extractive Summary (honest, grounded strictly in submitted text)
        sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", cleaned) if s.strip()]
        if len(sentences) <= 1:
            summary_parts = [f"Observation classified as '{pred_label}'."]
            if identified_categories:
                summary_parts.append(
                    f"Mentioned plastic waste types: {', '.join(identified_categories)}."
                )
            if env_contexts:
                summary_parts.append(
                    f"Environmental setting identified: {', '.join(env_contexts)}."
                )
            summary = " ".join(summary_parts)
        else:
            # Pick top 2 sentences by domain keyword density
            scored = []
            for s in sentences:
                s_tokens = set(re.findall(r"\b[a-zA-Z]+\b", s.lower()))
                score = len(s_tokens & (plastic_vocab | env_vocab | action_vocab))
                scored.append((score, s))
            scored.sort(key=lambda x: x[0], reverse=True)
            summary = " ".join(s for _, s in scored[:2])

        # 7. Practical Recommendations grounded in detected text context
        recommendations = self._generate_recommendations(
            pred_label, identified_categories, env_contexts, lower_text
        )

        elapsed_ms = round((time.perf_counter() - start_t) * 1000.0, 2)

        return {
            "submitted_text": cleaned,
            "word_count": word_count,
            "char_count": char_count,
            "classification": pred_label,
            "classification_method": "Scikit-learn TF-IDF + LogisticRegression Classifier",
            "classification_confidence": pred_conf,
            "identified_plastic_categories": identified_categories,
            "keywords": keywords,
            "key_phrases": key_phrases,
            "entities": entities,
            "environmental_contexts": env_contexts,
            "summary": summary,
            "recommendations": recommendations,
            "processing_time_ms": elapsed_ms,
        }

    @staticmethod
    def _generate_recommendations(
        classification: str,
        categories: List[str],
        locations: List[str],
        lower_text: str,
    ) -> List[str]:
        recs: List[str] = []
        if classification == "Not Plastic Pollution Related":
            recs.append("No immediate plastic waste remediation indicated from the text.")
            recs.append("Continue routine environmental monitoring and community awareness.")
            return recs

        if any(loc in locations for loc in ["river", "beach", "shoreline", "coast", "lake", "ocean", "stream", "estuary"]):
            recs.append("Prioritize shoreline or waterway cleanup before currents disperse plastics into micro-fragments.")
        if any(loc in locations for loc in ["drainage", "drain", "canal", "gutter"]) or "blocked" in lower_text or "clogged" in lower_text:
            recs.append("Clear blocked drainage channels promptly to prevent urban waterlogging and downstream waterway contamination.")
        if "plastic-bottles" in categories or "plastic_box" in categories:
            recs.append("Separate rigid PET/PP bottles and containers for municipal recycling recovery.")
        if "Plastic-Wrapper" in categories or "PlasticStraw" in categories or "Plastic Bags (General)" in categories:
            recs.append("Collect single-use wrappers, bags, and straws for dry waste disposal and consider local source-reduction policies.")
        if "Styrofoam" in categories:
            recs.append("Route expanded polystyrene (Styrofoam) fragments to specialized EPS collection points rather than standard curbside bins.")

        if not recs:
            recs.append("Document the site location and schedule targeted waste collection and segregation.")
            recs.append("Deploy covered sorting bins in the affected area to prevent windblown litter.")
        return recs


nlp_service = PlasticNLPService()
