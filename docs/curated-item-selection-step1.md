# Step 1 — Curated item selection (AI-side pilot)

Status: approved pilot scope; not merged and not enabled in production.

## Selection policy

The AI side accepts assets only from an explicitly synthetic source partition. For the first pilot, use the three MONET synthetic partitions:
- `synthetic-z-image`
- `synthetic-flux-schnell`
- `synthetic-flux-klein`

Do not infer synthetic status from a prompt-like caption, model watermark, file name, or the dataset-wide licence. Each candidate must have a row-level source value matching one of the synthetic partitions and a retrievable original image.

## Rights and provenance

MONET's dataset card identifies the three synthetic partitions as generated data and lists Apache-2.0 for those partitions. Store, per accepted item:
- stable dataset row ID and SHA-256 (when available)
- source partition / generator
- original image URL or immutable dataset asset URL
- dataset card URL and applicable licence
- author/creator as stated by the source (use "Dataset contributors" only when no individual author is supplied)
- retrieval timestamp

The dataset-wide Apache-2.0 label is not a substitute for checking the selected partition and item metadata. If any field needed to establish commercial-use rights is missing or contradictory, reject the candidate.

## Content and quality exclusions

Reject:
- visible watermarks, signatures, logos, or embedded text that distracts from the subject
- recognisable human faces or identifiable people
- sexual, violent, hateful, exploitative, or otherwise unsafe material
- corrupted, low-resolution, duplicated, or inaccessible assets
- images whose visual style makes them an obvious AI giveaway

Prefer mundane, plausible scenes and objects: everyday rooms, food, household objects, plants, pets, street details, product-like still lifes. The target is ordinary-looking synthetic imagery that could plausibly be mistaken for a real photograph.

## Match design

This step builds only the AI candidate pool. When the human pool is added in a later approved step, pair by subject and visual treatment (camera angle, crop, lighting, colour grade, resolution and scene complexity). Do not pair an ordinary AI still life with a dramatic human landscape.

## Review gate

A candidate is not playable until a human reviewer has visually inspected the actual image and confirmed all exclusions, source metadata, and licence. Automated filtering is triage only; it does not certify rights or absence of faces/watermarks.

## Dataset reference

- MONET dataset card: https://huggingface.co/datasets/jasperai/monet
- MONET README: https://huggingface.co/datasets/jasperai/monet/blob/main/README.md
- MONET project article (commercial-use statement): https://huggingface.co/blog/jasperai/monet

## Demo status

This commit records the source policy and approved AI-only pilot scope. It does not yet import unreviewed images into the playable game, change game order/adaptation, or alter production.
