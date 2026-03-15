import { parentPort, threadId, threadName } from 'worker_threads';
// Receive array from main thread
// Sort in ascending order
// Send back to main thread

let groupStat = new Map()
let pathStat = new Map()
let levelStat = new Map()
let count = null
let time = null

parentPort.on('message', (message) => {

    if (message.type == 'NEXT') {
        handleMessage(message.data)
    } else if (message.type == 'COMPLETED') {
        complete()
    } else {
        throw new Error(`unexpected message type ${message.type}`)
    }
});

function handleMessage(message) {
    const [_timestamp, level, _service, statusCode, responseTimeMs, _method, path] = message.split(" ")

    let group
    let code = parseInt(statusCode)
    switch (true) {
        case code >= 500:
            group = '5xx'
            break;
        case code >= 400:
            group = '4xx'
            break;
        case code >= 300:
            group = '3xx'
            break;
        case code >= 200:
            group = '2xx'
            break;
        case code >= 100:
            group = '1xx'
            break;
        default:
            throw new Error(`unexpected status code ${code}`)
    }
    incGroup(group, groupStat)
    incGroup(path, pathStat)
    incGroup(level, levelStat)
    count = count == null ? 1: count + 1;
    let paresedTime = parseInt(responseTimeMs, 10);
    time = time == null ? paresedTime : time + paresedTime
}

function incGroup(group, store) {
    if (store.has(group)) {
        store.set(group, store.get(group) + 1)
    } else {
        store.set(group, 1)
    }
}

function complete() {
    if (count == 0) {
        parentPort.postMessage(null)
        return
    }

    parentPort.postMessage({
        "total": count,
        "allTime": time,
        "levels": levelStat,
        "status": groupStat, 
        "paths": pathStat
    })
}