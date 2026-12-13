// Rebuild NASA/JPL Horizons Sun-centred ICRF vectors (AU, TDB).
import { writeFile, readFile } from 'node:fs/promises';
const url =
  'https://ssd.jpl.nasa.gov/api/horizons.api?format=json&COMMAND=%272060%3B%27&EPHEM_TYPE=VECTORS&CENTER=%27500%4010%27&START_TIME=1899-12-01&STOP_TIME=2051-03-01&STEP_SIZE=30d&OUT_UNITS=AU-D&REF_PLANE=FRAME&CSV_FORMAT=YES&VEC_TABLE=1&OBJ_DATA=NO';
const data = process.argv[2]
  ? JSON.parse(await readFile(process.argv[2], 'utf8'))
  : await (await fetch(url)).json();
if (!data.result?.includes('2060 Chiron') || !data.result.includes('ICRF'))
  throw Error('Unexpected body/frame');
const rows = data.result
  .split('$$SOE')[1]
  .split('$$EOE')[0]
  .trim()
  .split('\n')
  .map((line, i) => {
    const [jd, , ...fields] = line.split(',');
    const xyz = fields.slice(0, 3).map(Number);
    if (Number(jd) !== 2414989.5 + 30 * i || !xyz.every(Number.isFinite)) throw Error('Unexpected vector');
    return xyz.map((x) => Number(x.toFixed(10)));
  });
if (rows.length < 1840) throw Error('Incomplete ephemeris');
await writeFile(
  new URL('../api/_chiron.json', import.meta.url),
  '[\n' + rows.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n',
);
