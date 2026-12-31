# AI Matching & Fairness Architecture

## Scoring Formula
For each `(candidate, job)` pair, SmartATS computes an explainable weighted score in `[0, 100]`:

$$\text{Score} = 100 \times \left( w_{\text{req}} S_{\text{req}} + w_{\text{pref}} S_{\text{pref}} + w_{\text{sem}} S_{\text{sem}} + w_{\text{exp}} S_{\text{exp}} + w_{\text{edu}} S_{\text{edu}} \right)$$

- **$S_{\text{req}}$ (Default $w_{\text{req}} = 0.35$):** Required skill coverage using normalized `SkillTaxonomy` canonical names and partial credit for related skills.
- **$S_{\text{pref}}$ (Default $w_{\text{pref}} = 0.15$):** Preferred skill coverage.
- **$S_{\text{sem}}$ (Default $w_{\text{sem}} = 0.25$):** Cosine similarity between L2-normalized `SentenceTransformer (all-MiniLM-L6-v2)` embeddings of the sanitized resume/profile and job description.
- **$S_{\text{exp}}$ (Default $w_{\text{exp}} = 0.15$):** Alignment of candidate years of experience against job `[min_experience, max_experience]`.
- **$S_{\text{edu}}$ (Default $w_{\text{edu}} = 0.10$):** Alignment against job education requirements.

Weights are configurable per company in `CompanySettings` and enforced to sum to `1.00`.

## Fairness & Safety Guardrails
1. **PII & Protected Attribute Stripping:** Before embedding, `sanitize_text_for_matching` removes candidate name, email, phone, URLs, and protected demographic cues.
2. **Decision Support Only:** No automatic rejection rules exist; AI scores assist human reviewers.
3. **Explainability & Auditability:** Every `CandidateJobMatch` records component sub-scores, matched/missing skills, model version, and manual review flags.
4. **Human Overrides:** Recruiters can override AI scores with a mandatory justification recorded in `AuditLog`.
