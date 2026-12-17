# Screening and time model

## Section screening

The catalogue describes **test sections**. Southampton’s two 7 × 5 entries share a tunnel and have different operating ranges. They do not represent simultaneous capacity.

For each section, the planner uses the peak width, height and projected frontal area across the campaign, including supports. Dimensions must fit strictly inside both section dimensions. Equality leaves no geometric clearance. The envelope test does not enforce an engineering clearance margin.

Geometric blockage in percent is `100 × frontal area / (section width × section height)`. The ratio must be at or below the user’s limit. The sample 5% threshold is an input selected for the example. It is not a universal design criterion or a wall correction.

The minimum and maximum speeds come from the complete run matrix. Missing published minima trigger review. In the presence of conflicting maxima the lower figure bounds the unambiguous range, values between the two figures trigger review, and values above both fail. A speed-matched floor must cover the maximum requested speed. Equipment and balance checks apply only when requested. A component count alone does not establish which axes, loads, sampling rates or resolutions are available.

An outside result takes precedence over any unknowns. A review result means confirmation is needed. A match means the selected checks passed. Sort keys are the number of failed checks, the number of unknowns, ascending geometric blockage and a stable section identifier. Fees, pressure, Mach or Reynolds similarity, turbulence, availability, support interference, test-section length and measurement uncertainty are outside this screen.

## Run matrix

Use the exact header in [the example CSV](../examples/campaign.csv). Each line has six comma-separated fields. Use simple unquoted labels. The app accepts 1–250 rows.

| Field | Meaning |
| --- | --- |
| id | Unique run identifier |
| configuration | Case-sensitive label for all setup variables beyond speed and angle |
| speed_mps | Requested flow speed in metres per second |
| angle_deg | Incidence in degrees |
| role | `run` permits regrouping. `repeat` and `control` create fixed sequence boundaries. |
| block | A change of block starts a new group. Identical names in non-adjacent groups do not merge them. |

IDs, configurations and blocks use 1–32 letters, digits, spaces, dots, underscores or hyphens, starting with a letter or digit. Encode every relevant configuration change. Otherwise settings that actually differ may be flagged as duplicates. A later identical ordinary run within a free segment can be flagged for omission. Omission requires a positive choice, and editing the matrix resets the approvals. Omissions shorten the list, so protected runs can change row number while remaining in sequence.

Disable grouping if random order, warm-up, drift, hysteresis, calibration, safety constraints or fatigue are part of the experimental design. Splitting the matrix into blocks and assigning protected roles preserves important ordering boundaries. All proposed schedules require independent review.

## Algorithm

The first setup includes reaching the starting condition. Each run adds a fixed measurement duration. Each transition adds the configured time for each of configuration, speed and angle that changed. Changes are serial, symmetric and independent of change magnitude. There is no final return charge. A single free segment with up to 12 runs uses subset dynamic programming.

For subset S ending in run j, store the least transition time to reach j after visiting each run in S once. Initialise singletons with the entry transition. Extend each stored path by one unused run. Add the exit transition before choosing the cheapest endpoint, then follow the recorded predecessors. The search takes O(n² 2ⁿ) time and O(n 2ⁿ) storage per segment.

Larger segments compare the original order and twelve candidates from six lexicographic sort priorities in both directions. The planner accepts only strict improvements. Segments are visited left to right with both neighbours fixed during each comparison. Adjacent free segments can affect one another, so there is no global optimum claim across the whole campaign.

## Worked example

| Activity | Original minutes | Proposed minutes |
| --- | ---: | ---: |
| One setup | 50 | 50 |
| 14 measurements × 5 min | 70 | 70 |
| Configuration changes × 12 min | 8 × 12 = 96 | 2 × 12 = 24 |
| Speed changes × 3 min | 6 × 3 = 18 | 4 × 3 = 12 |
| Angle changes × 1 min | 4 × 1 = 4 | 6 × 1 = 6 |
| **Total** | **238** | **162** |

All 14 runs are retained. The 76-minute difference is 31.93% of the original 238 minutes. At an assumed £420 per hour it is equivalent to £532. The example assumes a separate manual engineering review of 120 minutes and an assisted review of 50 minutes. At £65 per hour the engineering difference is £75.83. The combined scenario difference is £607.83 before any minimum booking period or fixed fees.

The model separates omission effects (original order minus retained original order) from regrouping effects (retained original order minus proposed order). These values sum to the overall tunnel difference. The engineering assumptions never shorten the tunnel schedule. Negative engineering differences are preserved. Do not count engineering time twice if a facility rate already includes that labour.

The [sensitivity CSV](../examples/sensitivity.csv) changes only the assumed configuration-change duration and solves again. From 0 to 20 minutes per change, the saving in this example ranges from 9 to 124 minutes. Substitute observed setup and transition times before using this as a planning estimate.

## Evidence and model use

Source notes are short original summaries. Imported text is split into overlapping windows of up to 720 characters with a stride of 620. PDF page markers are retained where possible. BM25 uses k1 = 1.2 and b = 0.75. Term normalisation handles common variants. The top five positive-scoring passages are returned. Retrieval favours literal matches and can miss paraphrases or context across boundaries.

The optional Ollama adapter uses [structured outputs](https://docs.ollama.com/capabilities/structured-outputs) at the local [chat endpoint](https://docs.ollama.com/api/chat). It accepts a draft claim only if its source ID was retrieved, its quote occurs in the cited passage and the numeric tokens in the summary occur in the quote. These checks cannot prove meaning, unit consistency or completeness. Inspect the quote and original source. The generated answer is never used as a numerical input.

On import, a model can suggest structured fields. Numbers absent from the excerpt are rejected. A match to some number in the text does not prove correct attribution. Manual approval is mandatory. Pattern mode recognises labels such as `Section: 2.30 x 1.70 m`, `Speed: 6 to 42 m/s`, `Balance: 6 components` and explicit yes/no flags. Unmatched fields remain unknown. Focus on a single section per import.

A configured model may be unavailable. In that case the interface states that it is displaying retrieval results or pattern extraction. A local endpoint alone does not guarantee local inference for a cloud-backed model. Consult the [Ollama FAQ](https://docs.ollama.com/faq) and restrict your installation to approved local models before processing restricted material.
