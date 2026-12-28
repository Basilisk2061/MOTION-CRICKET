# File ownership

Ownership starts after roadmap approval. Use separate branches/worktrees from the same baseline when practical.

| Owner | Scope |
| --- | --- |
| UI | MainMenu navigation and overlay only, ModeOverlay, GameMenu, GuidedSetup, BattingHud, scoped CSS, copy and UI tests |
| Art | Models/Prototypes/ModularHead/ only, including source, renders and asset notes |
| Gameplay | Bowling Lab gameplay and focused tests. Lead approves any edit to shared Lab entry or protected calibration |
| Lead | App.tsx, shared state/types/scoring, scene and canvas lifecycle, shared character code, public runtime assets and cross-system integration |

When a dependency crosses ownership, request the smallest interface from the lead before editing. Freeze MenuGround and protected input/transport paths.
