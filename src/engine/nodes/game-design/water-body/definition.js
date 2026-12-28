import { pointsParameter, terrainInput, terrainOutput, maskOutput, number } from '../placement.js';
export const definition = {
  type: 'water-body', label: 'Water Body', category: 'Game Design', gameOnly: true,
  native: { category: 'A', implemented: true, generator: false },
  description: 'Detect natural basins and their independent water levels. Fill all basins, select individual basins, or draw a region across one or more basins. Water fills the complete selected basins without changing the heightmap.',
  inputs: [terrainInput], outputs: [terrainOutput, maskOutput('Water mask')],
  parameters: [
    {id:'mode', label:'Mode', type:'enum', default:'Automatic (all)', options:['Automatic (all)','Automatic (selected)','Manual region']},
    number('minArea','Minimum area (%)',.1,0,100,.05),
    number('minDepth','Minimum depth (height units)',.005,0,4,.001),
    number('fill','Fill (%)',90,1,100,1),
    pointsParameter,
  ]
};
