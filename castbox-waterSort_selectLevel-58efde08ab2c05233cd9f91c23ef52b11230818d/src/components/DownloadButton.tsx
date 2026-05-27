import React from 'react';
import downloadImage from '@/assets/images/download.png';
import download from '@/game/scenes/constants/download';
import './DownloadButton.css';

const DownloadButton: React.FC = () => {
    const handleClick = () => {
        download();
    };

    return (
        <div className="download-button-container">
            <img
                src={downloadImage}
                alt="Download"
                className="download-button"
                onClick={handleClick}
            />
        </div>
    );
};

export default DownloadButton;