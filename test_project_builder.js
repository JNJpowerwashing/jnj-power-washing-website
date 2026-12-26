const assert=require("node:assert/strict");
const {calculateProject}=require("./src/project-builder.js");
const h=(amount,condition="moderate")=>({service:"house",amount,condition});
const c=(amount,condition="moderate")=>({service:"concrete",amount,condition});
const f=(amount,condition="moderate")=>({service:"fence",amount,condition});
const cases=[
 [[],0,0,0],
 [[h(2000),c(2000),f(180)],970,0,0],
 [[h(3501),c(100)],200,1,0],
 [[h(""),{service:"deck"}],0,1,1],
 [[c(100,"heavy"),f(20,"heavy")],450,0,0],
 [[{service:"deck"}],0,1,0],
 [[c(10,"light")],0,0,1],
 [[h(-1),h(1.5),h("NaN")],0,0,3],
 [[h(1499,"light"),f(500,"heavy")],1550,0,0],
];
for(const [items,subtotal,custom,incomplete] of cases){const result=calculateProject(items);assert.deepEqual([result.subtotal,result.custom,result.incomplete],[subtotal,custom,incomplete],JSON.stringify(items));}
console.log("PASS: "+cases.length+" project pricing scenarios (combined, minimum, incomplete and custom).");
