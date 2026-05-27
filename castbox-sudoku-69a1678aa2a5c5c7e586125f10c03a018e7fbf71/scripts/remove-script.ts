import path from "path";
import fs from "fs";

const distPath = path.join(__dirname, '..', 'dist','index.html');
if (fs.existsSync(distPath)) {
    
    let html = fs.readFileSync(distPath, 'utf8');
    html = html.replace("<script><\\/script>", '<script/>');
    
    // Remove type="module" scripts (and crossorigin) from module tags and wrap their content with DOMContentLoaded
    html = html.replace(/(<script[^>]*?)(\s+type="module")?(\s+crossorigin[^>\s]*)?([^>]*>)([\s\S]*?)(<\/script>)/gi,
        (match, openTag, typeModule, crossorigin, attrs, content, closeTag) => {
            if (!typeModule) {
                return match;
            }
            // If content is not empty, wrap it with DOMContentLoaded
            if (content.trim()) {
                const wrappedContent = `document.addEventListener('DOMContentLoaded', function() {${content}});`;
                return `${openTag}${attrs}${wrappedContent}${closeTag}`;
            }
            return `${openTag}${attrs}${content}${closeTag}`;
        }
    );
    
    fs.writeFileSync(distPath, html);
}
