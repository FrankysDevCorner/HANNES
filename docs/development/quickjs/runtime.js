import variant from '@jitl/quickjs-wasmfile-release-sync';
import {newQuickJSWASMModuleFromVariant, newVariant, Scope} from 'quickjs-emscripten-core';
import binary from './quickjs.wasm';
export { Scope };
export async function createEngine(compiled) {
  const wasmModule = compiled ?? await WebAssembly.compile(binary);
  const engine = await newQuickJSWASMModuleFromVariant(newVariant(variant, {wasmModule}));
  return {engine, wasmModule};
}
