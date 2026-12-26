const assert=require("node:assert/strict");
const {getEstimate}=require("./src/estimate.js");
const cases=[["house",1499,"light",300],["house",1500,"moderate",375],["house",1999,"heavy",400],["house",2000,"light",375],["house",2500,"heavy",425],["house",2501,"moderate",425],["house",2999,"light",400],["house",3000,"heavy",500],["house",3500,"moderate",450],["house",3501,"light",null],["concrete",1000,"moderate",200],["concrete",2000,"heavy",360],["fence",100,"moderate",250],["fence",200,"heavy",500],["deck",100,"moderate",null],["house",0,"light",null]];
for(const [s,a,c,v] of cases)assert.equal(getEstimate(s,a,c),v,JSON.stringify([s,a,c,v]));
console.log("PASS: "+cases.length+" estimator cases, including boundary prices and minimums.");
