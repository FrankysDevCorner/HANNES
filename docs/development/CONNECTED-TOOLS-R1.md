# Connected terrain tools – private R1

Based on HANNES v1.5.3 (9554421b5ee7227499a82f29d08c742ec30d1b51). No release metadata, dependencies or project format changed.

## Reproduction and behavior

For Noise → Sculpt Layer → Crater Stamp → Road / Path → Building Pad → Output, selecting Noise used to expose Sculpt Layer and selecting Output exposed only Sculpt Layer. The brush found layers relative to the output, while placement tools only inspected the selection. This was reproduced in Chromium. A separate dependence on creation order was not established.

The focused node must belong to the active output branch. Traverse incoming connections breadth first, ordering siblings by input port and visiting shared ancestors once. Skip bypassed targets. The selected output exposes the complete upstream branch. Selecting Noise in the example exposes no tools. The output shows pad, road, crater and brush in that order. Existing root graph, surface and tool eligibility checks still apply.

Selecting a shortcut uses the existing node selection and tool events. The graph selection and Properties follow the tool, while the strip retains its original branch until the next explicit graph selection. Numbers are per icon and branch, not persistent node identifiers. Tooltips include custom node titles. The first five camera and display controls are unchanged. Long strips scroll horizontally.

## Node inventory

Terrace already supports levels, strength and edge softness. Slope Mask selects an inclination interval but does not establish navigation or connectivity. River Network computes drainage and channels. River Carving and River Delta are separate terrain effects. Path Carver has a three-point corridor and mask. The release has no dedicated Walkability Mask or interactive River Path. This iteration adds no nodes.

## Regression checks

Run the existing engine, deployment, browser and smoke groups via tests/quality_gate.py. Two new engine tests cover reversed insertion, shared inputs, disjoint outputs, bypass and disconnection. The new browser test creates nodes in reverse order, selects a named duplicate road, switches between tools and checks focus reset. Run python -B tests/distribution_test.py to test both packaging modes. Full engine verification requires npm access or a populated npm cache.

## R2 – Sculpt Layer availability

Selecting a standalone Sculpt Layer keeps the brush visible and disabled. A heightmap input and a path to the active output are required. Disconnecting either side deactivates the tool and hides the settings. The browser regression test test_sculpt_availability checks both partial connections, activation, disconnection and reconnection.

## R3 – Remaining tool availability

Crater Stamp, Mask Painter and Field Painter now keep a disabled tool visible when selected without an output connection. Crater Stamp and Mask Painter require terrain input. Field Painter and Spline retain optional reference inputs. Spline already supported the disabled state. The browser test test_remaining_tool_availability exercises all four tools, including activation and disconnection.

## R4 – Node groups

The toolbar reads the same expanded graph as the engine and resolves each tool to an authored node plus its instance path. Selecting a group collects contributing outputs, including nested groups. Clicking a shortcut navigates to its instance before selecting the internal node. Disconnected branches remain excluded. Invalid or ambiguous expansions do not provide active shortcuts.

Group edits use the same transaction and undo mechanism as Properties. Shared definitions stay shared. Strokes are collected until pointer release and discarded if the editing target changed. Group-controlled pad geometry and crater positions are protected from conflicting edits. Group-local preview jobs use the expanded instance and the existing evaluation dispatcher, including script consent. The normal main output remains the snapshot source.

Regression tests:
- test_group_terrain_tools checks a nested group, the active branch, pad placement, undo/redo, sculpt and crater tools.
- test_group_field_tools checks repeated instances of one template, selecting the intended path and editing masks, fields, splines and road points.

These changes do not migrate project data or add dependencies.
