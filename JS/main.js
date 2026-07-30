// MAIN
// This is the "wiring" file. It creates one of each class and connects them.
// Nothing else in the app should create a GraphModel, GraphView, or GraphController.

const model = new GraphModel();
const view = new GraphView('canvas');
const controller = new GraphController(model, view);

controller.refresh(); // initial draw (empty graph, 0 conflicts)