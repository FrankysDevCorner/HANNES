# Learn Settlement Layout with three templates

Open HANNES → Library → Templates → Game Design. Start from an empty project and use "Insert nodes". Each example is an ordinary editable graph, and the Settlement Layout controls are initially selected. The example uses your project resolution.

## Village Layout Basics · Beginner

Seven nodes. Start here. Change Layout from Regular to Organic, then try another Seed or a different Building density. The only required input is the terrain reference. The other nodes combine streets and plaza, combine their mask with building footprints, color the resulting plan, and apply those colors back to the original terrain.

## Coastal Village Layout · Beginner

Nine nodes. The Height Band Mask identifies land above the chosen sea level. It connects to Area Mask, which positions and constrains the plan. Change the band start or change the layout seed. The blue area represents water in the plan only; no water geometry is created.

## Village with Protected Grove · Intermediate

Ten nodes. Shape Generator sets the allowed development area. Edit the Exclusion Zone in 3D View to reserve a patch of land (dark green). The generator rejects whole intersecting lots rather than drawing truncated buildings. Roads and plaza can be clipped by the exclusion. No trees or objects are placed automatically.

## Reading the graph

- **Brown:** building footprint mask
- **Sand:** road and plaza masks
- **Green:** undeveloped land
- **Blue / dark green:** water or a protected grove, where applicable

Only Settlement Layout generates the village structure; the compositing and material nodes are a visualization of its outputs. The terrain heights remain unchanged. You can connect the individual masks to other HANNES nodes instead, or export them as needed. The Settlement Mask also covers open space inside the planned settlement envelope.

Defaults and colors are intended to make learning easy, not to simulate city growth, automatically assess slopes, model buildings, or generate game-ready objects.
