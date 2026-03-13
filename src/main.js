import readline from 'node:readline';
import {EOL} from 'node:os';


process.on('SIGINT', function () {
    console.log(EOL + `Thank you for using CLI Data Processor, goodbye!`);
    process.exit();
});

async function main() {
    const input = process.stdin;
    const rl = readline.createInterface({ input });

    rl.on('line', chunk => {
        input.setEncoding('utf8')
        const parts = chunk.split(" ")
        const command = parts[0]

        switch (command) {
            default:
                console.log(`Unexpected command ${command}`)
        }
    })
}

await main()