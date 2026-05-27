import path from "path";
import fs from "fs";

const distPath = path.join(__dirname, '..', 'dist','index.html');
if (fs.existsSync(distPath)) {
    
    let html = fs.readFileSync(distPath, 'utf8');
    html = html.replace("<script><\\/script>", '<script/>');
    fs.writeFileSync(distPath, html);
}