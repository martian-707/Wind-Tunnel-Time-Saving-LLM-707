# Verification and benchmarking

## Reproduce the example

From the repository root, use Node.js 24.

```sh
node scripts/build.mjs
node --test
node scripts/benchmark.mjs
```

The tests check the numerical and input contracts, facility screening, the query adapter, the HTTP service, persistence across restarts, report escaping and standalone rendering. An exhaustive comparison of 720 permutations checks one six-run problem with fixed endpoints. The matrix tests also cover 250 records. A synthetic model response tests quote and number checks. This does not measure the accuracy of a live LLM.

The benchmark records all individual results in [benchmark.json](../examples/benchmark.json). The starter catalogue agreed with 15 hand-labelled screening cases. All eight keyword prompts retrieved a passage about the expected section first. These small fixtures were written against this catalogue and are regression checks. They do not establish general retrieval accuracy, facility suitability or real savings.

The PDF test verifies the example document if PDF.js is installed. In core-only mode it checks that the service reports the missing optional capability.

## Browser checks

The repository includes a GitHub Actions workflow with separate Node and Chromium jobs. To run the Chromium job locally on a machine with browser support and network access for installing test dependencies, use the following.

```sh
npm install --no-save --package-lock=false playwright@1.57.0 pdfjs-dist@5.6.205
npx playwright install chromium
node scripts/build.mjs
node scripts/browser-smoke.mjs
```

The test opens both versions, changes inputs, filters sections, saves a snapshot, reviews a duplicate, imports a note and checks report downloads. It also checks page widths of 390, 768 and 1370 pixels.

## Establish engineering time savings

Choose representative briefs and build a reference list of pass, review and outside decisions with a second reviewer. Freeze the source versions. Record decisions at the same level in both workflows, such as one status per section.

1. Define when timing starts and stops. Include setup, document retrieval, verification, corrections and production of the same final deliverable.
2. Alternate manual-first and assisted-first reviews between equivalent tasks or independent reviewers to reduce recall effects.
3. Use **Time & cost → Log trial** to record both elapsed times and the count of correct assisted decisions against the reference. Include slow or unsuccessful trials. Retain the raw decision sheets and manual accuracy outside the app.
4. Export the trial log. Calculate total time difference as the sum of manual minutes less the sum of assisted minutes. Divide by summed manual minutes for a weighted percentage. The displayed agreement is total correct assisted decisions divided by total judged decisions.
5. Report the number of paired tasks, time distribution, disagreements, reviewer experience and review conditions. Investigate false matches individually. A faster review with more false positives may be unacceptable.

## Establish tunnel time savings

Keep the measurement scope and number of protected repeats constant. Ask the test lead to approve any reordering. Use actual setup, changeover and acquisition logs to replace the illustrative inputs. Compare planned and actual occupancies for comparable programmes. Record excluded activities such as downtime or calibration. Measure schedule effects and omitted runs separately. A reduction in simulated minutes does not imply a lower invoice when a supplier charges by fixed slots.
