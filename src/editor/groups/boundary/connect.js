import { GROUP_INPUT_ID, GROUP_OUTPUT_ID, editorState } from "../../app/state.js";
import { evaluate } from "../../evaluation/evaluate.js";
import { isBoundaryId, setMessage } from "../../graph/model.js";
import { render } from "../../graph/node-view.js";
import { groupById } from "../group-navigation.js";
import { commitGroupEdit } from "./edit-transaction.js";

export function connectBoundary(from, to) {
  const group = groupById(editorState.activeGroupId);
  if (from.node === GROUP_INPUT_ID && to.node !== GROUP_OUTPUT_ID && !isBoundaryId(to.node)) {
    const entry = group.inputs.find((p) => p.id === from.port);
    if (!entry) return setMessage("Unknown group input.", true);
    if (group.connections.some((c) => c.to.node === to.node && c.to.input === to.port))
      return setMessage("Disconnect the existing internal wire first.", true);
    if (group.inputs.some((p) => p !== entry && p.to.node === to.node && p.to.input === to.port))
      return setMessage("That internal input is already exposed.", true);
    const old = { ...entry.to };
    if (
      commitGroupEdit(() => {
        entry.to = { node: to.node, input: to.port };
      }) === false
    )
      entry.to = old;
  } else if (
    to.node === GROUP_OUTPUT_ID &&
    from.node !== GROUP_INPUT_ID &&
    !isBoundaryId(from.node)
  ) {
    const entry = group.outputs.find((p) => p.id === to.port);
    if (!entry) return setMessage("Unknown group output.", true);
    if (
      group.outputs.some(
        (p) => p !== entry && p.from.node === from.node && p.from.output === from.port,
      )
    )
      return setMessage("This internal output is already exposed.", true);
    const old = { ...entry.from };
    if (
      commitGroupEdit(() => {
        entry.from = { node: from.node, output: from.port };
      }) === false
    )
      entry.from = old;
  } else {
    return setMessage(
      "Connect Group Input to an internal input, or an internal output to Group Output.",
      true,
    );
  }
  editorState.pending = null;
  render();
  evaluate();
}
