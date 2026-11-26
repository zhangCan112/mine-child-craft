'use strict';
/* W1c-06b 行为直证探针(仓外临时, 结论入库): 480² 北门落点埋 2 后,
   引擎 physics 步进是否把玩家推出(卡死 vs 弹出) */
const path = require('path');
const ROOT = path.join(__dirname, '..', '..'); /* 仓库根(.scratch/world-tuning-eng/ 上溯两级) */
const {mkSizedWorld} = require(path.join(ROOT, 'test/helpers/sized-world.js'));
const w = mkSizedWorld({size: 480});
w.build('home');
/* 北门落点格 (218, 26): 玩家浮点位 = 格中心 +0.5, 脚 y=25(埋位: 格 25 泥土/26 实心) */
w.run('(pos.x = 218.5, pos.y = 25, pos.z = 26.5, vel.x = 0, vel.y = 0, vel.z = 0, flyMode = false, onGround = false, yaw = 0, "set")');
console.log('t=0  :', w.run('JSON.stringify({x: pos.x, y: pos.y, z: pos.z, onGround, embedded: (function(){var EPS=1e-4;var minX=Math.floor(pos.x-PLAYER.hx+EPS),maxX=Math.floor(pos.x+PLAYER.hx-EPS),minY=Math.floor(pos.y+EPS),maxY=Math.floor(pos.y+PLAYER.height-EPS),minZ=Math.floor(pos.z-PLAYER.hz+EPS),maxZ=Math.floor(pos.z+PLAYER.hz-EPS);for(var x=minX;x<=maxX;x++)for(var y=minY;y<=maxY;y++)for(var z=minZ;z<=maxZ;z++)if(isSolid(getBlock(x,y,z)))return true;return false;})()})'));
for (let f = 1; f <= 12; f++) {
  w.run('(typeof keys === "undefined" && (keys = {}), typeof touchMove === "undefined" && (touchMove = {x: 0, y: 0}), typeof touchSprint === "undefined" && (touchSprint = false), physics(0.016))');
  if (f <= 4 || f === 12) {
    console.log('t=' + f + ' :', w.run('JSON.stringify({x: pos.x, y: pos.y, z: pos.z, onGround})'));
  }
}
console.log('physics probe done');
