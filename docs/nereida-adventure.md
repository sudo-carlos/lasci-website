# Nereida — original 2D investigation RPG

Leo is the protagonist of a 12-chapter expedition. Each chapter has an investigation chamber and a workshop; players explore with arrow/WASD keys, touch, clicks or on-screen arrows. The rooms have hand-programmed original pixel art, environmental collision and pathfinding, characters, a locked instrument cabinet, a notebook and physical components. A trail of recovered transmissions reveals the cause of the station's shutdown.

Players gather the crew's requirements, technical schematic, reference measurements and maintenance key. The diagnostic instrument accepts a physical quantity calculated from the evidence (four advanced chapters require two linked calculations). The workshop remains inaccessible until reference calibration. Players then inspect available components, assemble a candidate, and run the original physics models; the model's results are not exposed while choosing components. The existing efficiency stars and chapter unlocks remain intact.

The seven locales use translated original text. Guest data, JSON import/export, existing completed missions, Google sign-in, private save sync, opt-in leaderboard and achievement sharing remain compatible. In-progress investigations and partly assembled equipment are saved; cloud merging preserves clues from concurrent same-generation campaigns while a replay begins a new generation.

Validation:
- `node tests/rpg/validate-adventure.cjs .` enumerates all 288 offered component configurations, requires a three-star solution in each chapter, validates the room paths and state constraints.
- `node tests/rpg/validate-rpg.cjs .` verifies the 9,692 original model combinations.
- `node tests/rpg/validate-cloud.cjs .` checks state merging, rank properties and generation-based replays.
- Manual browser checks: complete Chapter 1 with a failed and passing trial; Chapter 3 two-reading calibration, reload recovery, localized render in all seven languages; Portuguese, English and Japanese responsive layout at 320, 375 and 430 px. No real Firebase account used in this local gameplay test.
