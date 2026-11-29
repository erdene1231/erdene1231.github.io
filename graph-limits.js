// Standard graph defaults stay compact. Authored fixed-aspect figures opt into
// a larger bound while retaining the existing 100-edge and 60-shape budgets.
export const MAX_GRAPH_NODES=32;
export const MAX_ARTBOARD_NODES=64;
export const maxGraphNodes=graph=>graph.artboard?MAX_ARTBOARD_NODES:MAX_GRAPH_NODES;
