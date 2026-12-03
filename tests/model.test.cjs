const {test}=require('node:test');
const assert=require('node:assert/strict');
const {bestOffers}=require('../dist/model');
const hotel=(name,price,commissionPct=10)=>({name,price,commissionPct,city:'delhi',hotelId:name});
test('overlap, normalization, unique hotels and winning commission',()=>{
 assert.deepEqual(bestOffers([{supplier:'Supplier A',hotels:[hotel('Holtin',6000),hotel('Lotus',4200)]},{supplier:'Supplier B',hotels:[hotel(' holtin ',5340,20)]}]),[{name:'Lotus',price:4200,supplier:'Supplier A',commissionPct:10},{name:'holtin',price:5340,supplier:'Supplier B',commissionPct:20}]);
});
test('equal price prefers A',()=>assert.equal(bestOffers([{supplier:'Supplier B',hotels:[hotel('X',10)]},{supplier:'Supplier A',hotels:[hotel('X',10)]}])[0].supplier,'Supplier A'));
test('empty input',()=>assert.deepEqual(bestOffers([]),[]));
