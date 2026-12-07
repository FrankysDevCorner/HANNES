// Internal execution compatibility adapters; public categories are defined by category folders.
import { definition as d0 } from "../../compositing/combine/definition.js";
import { execute as e0 } from "../../compositing/combine/implementation.js";
import { definition as d1 } from "../../compositing/masked-blend/definition.js";
import { execute as e1 } from "../../compositing/masked-blend/implementation.js";
import { definition as d2 } from "../../compositing/domain-warp/definition.js";
import { execute as e2 } from "../../compositing/domain-warp/implementation.js";
import { definition as d3 } from "../../compositing/slope-blend/definition.js";
import { execute as e3 } from "../../compositing/slope-blend/implementation.js";
import { definition as d5 } from "../../compositing/field-interference/definition.js";
import { execute as e5 } from "../../compositing/field-interference/implementation.js";
export const definitions = [d0,d1,d2,d3,d5];
export const executors = {"combine":e0,"masked-blend":e1,"domain-warp":e2,"slope-blend":e3,"field-interference":e5};
