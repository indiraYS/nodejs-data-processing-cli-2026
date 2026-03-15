import { Worker } from 'worker_threads';
import { access } from 'node:fs/promises';
import os from 'os';
import { constants, createReadStream, createWriteStream } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { Transform } from 'stream';




function aggreagete(results) {
    let totalTime = 0
    let totalCount = 0;
    let levels = new Map()
    let status = new Map()
    let paths = new Map()
    
    for (let res of results) {
        if (res == null) continue
        totalTime += res.allTime
        totalCount += res.total
        sumMap(levels, res.levels)
        sumMap(status, res.status)
        sumMap(paths, res.paths)
        //console.log(paths)
    }
    let totalAvgTime = (totalTime / totalCount).toFixed(2);
    return {
        "total": totalCount, 
        "levels": Object.fromEntries(levels),
        "status":  Object.fromEntries(status),
        "topPaths": topPath(paths),
        "avgResponseTimeMs": totalAvgTime
    }
}

function topPath(paths) {
    let arr = [...paths];
    arr.sort((a, b) => b[1] - a[1]);
    let top = arr.slice(0, 3);
    return top.map(arr => { return {"path": arr[0] , "count": arr[1]} })
}

function sumMap(map1, map2) {
    for (let k1 of map1.keys()) {
        if (map2.get(k1) != undefined) {
            map1.set(k1, map1.get(k1) + map2.get(k1));
        }
    }

    for (let k2 of map2.keys()) {
        if (map1.get(k2) == undefined) {
            map1.set(k2, map2.get(k2))
        }
    }
}

class FileSplitter extends Transform {
    constructor(workers) {
        super()
        this.workers = workers;
        this.next = 0;     // written rows
        this.remainder = '';     // incomplete trailing text from previous chunk
    }

    _transform(chunk, encoding, callback) {
        const data = this.remainder + chunk.toString();
        const lines = data.split('\n');

        // Last element is either '' (if data ended with \n) or an
        // incomplete line — save it for the next _transform call.
        this.remainder = lines.pop();

        for (const line of lines) {
            let workerIdx = this.next % this.workers.length;
            this.workers[workerIdx].postMessage({ type: 'NEXT', data: line });
            this.next++;
        }
        callback();
    }

    _flush(callback) {
        for (const worker of this.workers) {
            worker.postMessage({ type: 'COMPLETED' });
        }
        callback();
    }
}


function getArg(args, name) {
    if (args.indexOf(name) > -1) {
        if (args.length <= args.indexOf(name)+1 ) {
            // console.error(`[${name}] argument value not specified`)
            return null;
        }
        return args[args.indexOf(name)+1]
    }
    return null
}

export const stat = async (args) => {
    let outputFile = getArg(args, '--output')

    const cpuCount = os.cpus().length;
    let workers = []
    let file = getArg(args, '--input')
    if ( file == null ) {
        console.log('Operation failed')
        return
    }

    if ( outputFile == null ) {
        console.log('Operation failed')
        return
    }

    const __filename = fileURLToPath(import.meta.url);
    const __dirname = dirname(__filename).replace("commands", "worker");

    // // check if fail accessible
    // const file = join("workspace", "logs.txt")
    try {
        await access(file, constants.F_OK)
    } catch (err) {
        console.log('Operation failed')
        return
    }

    let promises = []

    // create workers
    for (let i=0 ; i < cpuCount; i++) {
        const worker = new Worker(join(__dirname, 'logWorker.js'))

        promises.push(new Promise((resolve, reject) => {
            worker.on('message', (sorted) => resolve(sorted)) // wait until worker is done

            worker.on('error', (err) => reject(err))

            worker.on('exit', (code) => {
                if (code != 0) reject(new Error(`Worker exited with code ${code}`))
            })
        }))

        workers.push(worker)
    }

    const readable = createReadStream(file, { encoding: 'utf-8' }); // create file stream
    const splitter = new FileSplitter(workers);

    
    readable
        .pipe(splitter)
    const promiseResults = await Promise.all(promises)    
    const result = aggreagete(promiseResults)

    
    let writable = createWriteStream(outputFile);
    writable.write(JSON.stringify(result, null, 4))
}