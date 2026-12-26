#!/usr/bin/env node
"use strict";
// One file for the Cloudflare editor: validator + server. Not committed (store/dist is ignored).
const fs=require("fs"),path=require("path"),root=path.resolve(__dirname,"..");
const read=f=>fs.readFileSync(path.join(root,"store",f),"utf8").replace(/\r\n/g,"\n");
const imp='import {validateAddonPreset,zlVerCmp,CARD_TYPES} from "./validator.mjs";\n',exp="export {validateAddonPreset,zlVerCmp,CARD_TYPES};\n",w=read("worker.mjs"),v=read("validator.mjs");
if(!w.includes(imp)||!v.includes(exp))throw Error("store bundle: import/export line changed");
fs.mkdirSync(path.join(root,"store","dist"),{recursive:true});
fs.writeFileSync(path.join(root,"store","dist","worker.mjs"),v.replace(exp,"")+w.replace(imp,""));
console.log("store/dist/worker.mjs "+fs.statSync(path.join(root,"store","dist","worker.mjs")).size+" B");
