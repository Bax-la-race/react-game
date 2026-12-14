const { useEffect, useRef, useState } = React;

const CELL_SIZE = 6;
const GRID_SIZE = 128;
const GRASS_PERCENTAGE = 75;
const PLAYER_SIZE = 18;
const WATER_MIN_SIZE = 32;

/**
 * Generates the cells for the terrain.
 * @returns {Cell[]} an array of cells.
 */
function generateTerrain() {
    const proportion = Math.max(0, Math.min(100, GRASS_PERCENTAGE)) / 100;
    let values = Array.from({ length: GRID_SIZE }, () =>
        Array.from({ length: GRID_SIZE }, () => Math.random())
    );
    // Le lissage crée des zones voisines de terrain similaire.
    for (let pass = 0; pass < 5; pass++) {
    values = values.map((ligne, y) =>
        ligne.map((_, x) => {
            let sum = 0;
            let num = 0;
            for (let dy = -1; dy <= 1; dy++) {
                for (let dx = -1; dx <= 1; dx++) {
                const ny = y + dy;
                const nx = x + dx;
                if (ny >= 0 && ny < GRID_SIZE && nx >= 0 && nx < GRID_SIZE) {
                    sum += values[ny][nx];
                    num++;
                }
                }
            }
            return sum / num;
        })
    );
    }
    const grassAmount = Math.round(GRID_SIZE * GRID_SIZE * proportion);
    const casesTriees = Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, index) => index).sort((a, b) => {
        const aValue = values[Math.floor(a / GRID_SIZE)][a % GRID_SIZE];
        const bValue = values[Math.floor(b / GRID_SIZE)][b % GRID_SIZE];
        return bValue - aValue;
    });
    const grassCells = new Set(casesTriees.slice(0, grassAmount));
    const terrain = Array.from({ length: GRID_SIZE }, (_, y) =>
    Array.from({ length: GRID_SIZE }, (_, x) =>
        grassCells.has(y * GRID_SIZE + x) ? "grass" : "water"
    )
    );

    // Converting water surfaces which are too small into rocks
    const terrainFinal = terrain.map((ligne) => [...ligne]);
    const visitees = Array.from({ length: GRID_SIZE }, () =>
        Array(GRID_SIZE).fill(false)
    );
    for (let y = 0; y < GRID_SIZE; y++) {
        for (let x = 0; x < GRID_SIZE; x++) {
            if (terrain[y][x] !== "water" || visitees[y][x])
                continue;
            const zone = [];
            const pile = [[x, y]];
            visitees[y][x] = true;
            while (pile.length > 0) {
                const [cx, cy] = pile.pop();
                zone.push([cx, cy]);
                const voisins = [
                    [cx, cy - 1],
                    [cx, cy + 1],
                    [cx - 1, cy],
                    [cx + 1, cy]
                ];
                for (const [nx, ny] of voisins) {
                    if (nx >= 0 &&
                    nx < GRID_SIZE &&
                    ny >= 0 &&
                    ny < GRID_SIZE &&
                    terrain[ny][nx] === "water" &&
                    !visitees[ny][nx]
                    ) {
                        visitees[ny][nx] = true;
                        pile.push([nx, ny]);
                    }
                }
            }
            if (zone.length < WATER_MIN_SIZE) {
                for (const [cx, cy] of zone) {
                    terrainFinal[cy][cx] = "rock";
                }
            }
        }
    }

    return terrainFinal.map((ligne, y) =>
    ligne.map((type, x) => {
        if (type !== "water") return type;
        const touchesGrass = [
        [x, y - 1],
        [x, y + 1],
        [x - 1, y],
        [x + 1, y],
        ].some(
        ([nx, ny]) =>
            nx >= 0 &&
            nx < GRID_SIZE &&
            ny >= 0 &&
            ny < GRID_SIZE &&
            terrainFinal[ny][nx] === "grass"
        );
        return touchesGrass ? "water shallow" : "water";
    })
    );
}

function App() {
    const [terrain] = useState(() => generateTerrain());
    const [position, setPosition] = useState(() => {
        const positionsHerbe = [];
        terrain.forEach((ligne, y) => {
            ligne.forEach((type, x) => {
                if (type === "grass")
                    positionsHerbe.push({ x, y });
            });
        });
        return positionsHerbe[
            Math.floor(Math.random() * positionsHerbe.length)
        ];
    });

    const [maintainedClick, setMaintainedClick] = useState(false);
    const targetRef = useRef(null);

    function updateTarget(event) {
        const rect = event.currentTarget.getBoundingClientRect();
        targetRef.current = {
            x: Math.max(
                0, Math.min(
                    GRID_SIZE - PLAYER_SIZE,
                    Math.floor((event.clientX - rect.left) / CELL_SIZE)
                )
            ),
            y: Math.max(
                0, Math.min(
                    GRID_SIZE - PLAYER_SIZE,
                    Math.floor((event.clientY - rect.top) / CELL_SIZE)
                )
            ),
        };
    }

    function startMove(event) {
        event.preventDefault();
        event.currentTarget.setPointerCapture(event.pointerId);
        updateTarget(event);
        setMaintainedClick(true);
    }

    function stopMove() {
        targetRef.current = null;
        setMaintainedClick(false);
    }

    useEffect(() => {
        if (!maintainedClick)
            return;

        const interval = setInterval(() => {
            const target = targetRef.current;
            if (!target)
                return;
            setPosition((current) => {
                const dx = target.x - current.x;
                const dy = target.y - current.y;
                if (dx === 0 && dy === 0)
                    return current;

                const nextPosition = Math.abs(dx) >= Math.abs(dy)
                        ? { x: current.x + Math.sign(dx), y: current.y }
                        : { x: current.x, y: current.y + Math.sign(dy) };
                return terrain[nextPosition.y][nextPosition.x] === "grass" || terrain[nextPosition.y][nextPosition.x] === "water shallow"
                        ? nextPosition
                        : current;
            });
        }, 120);
        return () => clearInterval(interval);
    }, [maintainedClick, terrain]);

    /*useEffect(() => {
        function move(event) {
            const MOVES = {
                ArrowUp: [0, -1], z: [0, -1],
                ArrowDown: [0, 1], s: [0, 1],
                ArrowLeft: [-1, 0], q: [-1, 0],
                ArrowRight: [1, 0], d: [1, 0],
            };

            const move = MOVES[event.key];
            if (!move)
                return;
            event.preventDefault();
            const [dx, dy] = move;

            setPosition((old) => {
                const x = Math.max(0, Math.min(GRID_SIZE - 1, old.x + dx));
                const y = Math.max(0, Math.min(GRID_SIZE - 1, old.y + dy));
                return terrain[y][x] === "grass" || terrain[y][x] === "water shallow" ? { x, y } : old;
            });
        }

        window.addEventListener("keydown", move);
        return () => window.removeEventListener("keydown", move);
    }, []);*/

    return (
        <div className="grid"
            style={{ gridTemplateColumns: `repeat(${GRID_SIZE}, ${CELL_SIZE}px)` }}
            onPointerDown={startMove}
            onPointerMove={updateTarget}
            onPointerUp={stopMove}
            onPointerCancel={stopMove}
        >
            {Array.from({ length: GRID_SIZE * GRID_SIZE }, (_, index) => {
                const x = index % GRID_SIZE;
                const y = Math.floor(index / GRID_SIZE);
                const classes = ['cell', terrain[y][x]];

                return (<div key={index} className={classes.join(' ')} />);
            })}
            <div id="player"
                style={{
                    left: position.x * CELL_SIZE - (PLAYER_SIZE / 2),
                    top: position.y * CELL_SIZE - PLAYER_SIZE,
                    width: PLAYER_SIZE,
                    height: PLAYER_SIZE,
                }}>
            </div>
        </div>
    );
}

ReactDOM.createRoot(document.getElementById("root")).render(<App />);
