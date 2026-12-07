// Source-only presets: never replace ports, controls, resolution or connections.
export const scriptExamples = [
 ['Basics','Constant','Flat surface.', 'return 0.5;'],
 ['Basics','Gradient','Linear ramp along X.', 'return x;'],
 ['Basics','Sine Waves','Parallel waves.', 'return 0.5 + 0.2 * Math.sin(x * Math.PI * 12);'],
 ['Geometry','Pyramid','Square pyramid.', 'return Math.max(0, 1 - 2 * Math.max(Math.abs(x-0.5), Math.abs(y-0.5)));'],
 ['Geometry','Dome','Rounded hill.', 'return Math.sqrt(Math.max(0, 1 - 4*((x-0.5)**2+(y-0.5)**2)));'],
 ['Geometry','Rings','Concentric ripples.', 'const r = Math.hypot(x-0.5,y-0.5);\nreturn 0.5 + 0.2*Math.cos(r*60);'],
 ['Geometry','Spiral','Twisting ridges.', 'const dx=x-0.5, dy=y-0.5;\nreturn 0.5+0.2*Math.sin(50*Math.hypot(dx,dy)+4*Math.atan2(dy,dx));'],
 ['Terrain','Crater','Raised rim and depressed center.', 'const r=Math.hypot(x-0.5,y-0.5);\nreturn 0.4+0.25*Math.exp(-((r-0.23)**2)/0.002)-0.25*Math.exp(-r*r/0.02);'],
 ['Terrain','Volcano','Cone with summit crater.', 'const r=Math.hypot(x-0.5,y-0.5);\nreturn 0.1+0.7*Math.max(0,1-r*2.4)-0.4*Math.exp(-r*r/0.004);'],
 ['Terrain','Canyon','Meandering valley.', 'const d=Math.abs(x-0.5-0.12*Math.sin(y*12));\nreturn 0.15+0.65*(1-Math.exp(-d*d/0.004));'],
 ['Terrain','Dunes','Curved sand ridges.', 'return 0.4+0.15*Math.sin(35*x+3*Math.sin(y*9));'],
 ['Patterns','Checkerboard','Alternating raised tiles.', 'return (Math.floor(x*8)+Math.floor(y*8))%2 ? 0.7 : 0.3;'],
 ['Patterns','Interference','Crossing wave fields.', 'return 0.5+0.2*Math.sin(x*45)*Math.cos(y*37);'],
 ['Patterns','Hexagonal Cells','Distance to staggered triangular lattice.', 'const u=x*10,v=y*10/Math.sqrt(3);\nconst a=Math.hypot(u-Math.round(u),(v-Math.round(v))*Math.sqrt(3));\nconst b=Math.hypot(u-0.5-Math.round(u-0.5),(v-0.5-Math.round(v-0.5))*Math.sqrt(3));\nreturn 0.2+0.6*Math.min(a,b);'],
 ['Advanced','Mandelbrot','Bounded escape-time fractal.', 'const a=x*3.2-2.2,b=y*2.4-1.2;\nlet u=0,v=0,i=0;\nfor(;i<32 && u*u+v*v<4;i++){const t=u*u-v*v+a;v=2*u*v+b;u=t;}\nreturn i/32;'],
 ['Advanced','Domain Distortion','Warped interference.', 'const u=x+0.12*Math.sin(y*20),v=y+0.1*Math.cos(x*17);\nreturn 0.5+0.25*Math.sin(u*35)*Math.cos(v*29);'],
 ['Input Processing','Relief Scale','Connect a heightmap for meaningful results.', 'return 0.5+(height-0.5)*0.2;'],
 ['Input Processing','Quantization','Connect a heightmap to create terraces.', 'return Math.round(height*8)/8;'],
 ['Input Processing','Two Terrain Blend','Connect primary and optional terrainB (or a custom port named terrainB).', 'return (height+(inputs.terrainB ?? height))*0.5;'],
 ['Input Processing','Adjustable Gain','Optional numeric control named gain; default 0.5.', 'return 0.5+(height-0.5)*(params.gain ?? 0.5);'],
].map(([category,title,description,code],i)=>Object.freeze({id:`example-${i+1}`,category,title,description,source:`// ${title}\n// ${description}\n${code}`}));
scriptExamples.push(Object.freeze({id:'example-21',category:'Multi Output',title:'Island & Coast Mask',description:'Island relief with a separate coastal mask.',source:'// Island relief and coastal mask\nconst r = Math.hypot(x-0.5,y-0.5);\nreturn {heightmap: Math.max(0,1-r*2.4), coast: Math.max(0,1-Math.abs(r-0.32)*25)};',parameters:{scriptOutputs:[{id:'script-out-coast',name:'coast',kind:'mask'}]}}),Object.freeze({id:'example-22',category:'Multi Output',title:'Ridges & Valleys',description:'Wave terrain with separate ridge and valley masks.',source:'// Three independent output channels\nconst h = 0.5+0.3*Math.sin(x*30+2*Math.sin(y*12));\nreturn {heightmap:h, ridges:Math.max(0,(h-0.5)*3), valleys:Math.max(0,(0.5-h)*3)};',parameters:{scriptOutputs:[{id:'script-out-ridges',name:'ridges',kind:'mask'},{id:'script-out-valleys',name:'valleys',kind:'mask'}]}}));
export const scriptApi = `height: primary input sample (0 without connected inputs in custom mode).\nx, y: normalized pixel coordinates, 0–1.\nparams: custom numeric/boolean controls by name.\ninputs.heightmap: primary sample; inputs.name: connected custom input alias; legacy secondary input: inputs.terrainB. Unconnected optional aliases may be undefined.\nReturn a finite number for one output. With extra outputs, return an object keyed by output names, including heightmap; masks clamp to 0–1.\nInputs must have matching dimensions. Without inputs, custom resolution is 16–2048.\nTrusted JavaScript only: a Worker is not a security sandbox. Keep loops bounded.\nLoad source replaces source only, not ports or controls. Insert node restores the full preset. Multi-output examples must be inserted as new nodes.`;
