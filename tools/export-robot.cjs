'use strict';
// Reproduce the same native C++ export that the browser generates.
const fs = require('node:fs');
const path = require('node:path');
const project = process.argv[3] === '--guard-room'
    ? require('../examples/robot-guard-room.nesvga.json')
    : process.argv[3] === '--collision-room'
    ? require('../examples/robot-collision-room.nesvga.json')
    : process.argv[3] === '--animation'
        ? require('../examples/robot-explorer-animation.nesvga.json')
        : require('../examples/robot-explorer.nesvga.json');
const exporter = require('../src/platformer-export.js');

if (!process.argv[2]) {
    throw new Error('Usage: node tools/export-robot.cjs <output-directory> [--collision-room|--animation|--guard-room]');
}

const output = path.resolve(process.argv[2]);
for (const [name, content] of Object.entries(exporter.files(project))) {
    const file = path.join(output, name);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
}
console.log('Native sketch: ' + path.join(output, 'PlatformGame', 'PlatformGame.ino'));
