// @ts-check
/** Shared JSDoc types. This module has no runtime code.
 *
 * @typedef {{node: string, output: string}} OutputRef
 * @typedef {{node: string, input: string}} InputRef
 * @typedef {{from: OutputRef, to: InputRef}} Connection
 *
 * @typedef {object} GraphNode
 * @property {string} id
 * @property {string} type
 * @property {Record<string, any>} [parameters]
 * @property {string} [title]
 * @property {boolean} [bypassed]
 * @property {string} [groupId] Only for type "group".
 *
 * @typedef {object} Graph
 * @property {GraphNode[]} nodes
 * @property {Connection[]} connections
 * @property {object[]} [frames]
 *
 * @typedef {object} Port
 * @property {string} id
 * @property {string} type
 * @property {string} [label]
 *
 * @typedef {object} GroupFields
 * @property {string} id
 * @property {string} [name]
 * @property {(Port & {to: InputRef})[]} inputs
 * @property {(Port & {from: OutputRef})[]} outputs
 * @property {any[]} [parameters]
 *
 * @typedef {Graph & GroupFields} Group
 */
export {};
