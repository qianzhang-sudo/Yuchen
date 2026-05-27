import { useRef } from 'react';
import { IRefPhaserGame, PhaserGame } from './game/PhaserGame';
import './index.css';
import { EditorUI } from './components/EditorUI';

function App() {
    const phaserRef = useRef<IRefPhaserGame | null>(null);

    return (
        <div id="app">
            <PhaserGame ref={phaserRef} currentActiveScene={() => {}} />
            <EditorUI />
        </div>
    );
}

export default App;
