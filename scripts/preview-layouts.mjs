import { readFile } from "node:fs/promises";
import { preview } from "vite";

const files = {
  "/layout-preview.html": ["layout-preview.html", "text/html"],
  "/layout-preview.js": ["layout-preview.js", "text/javascript"]
};
const server = await preview({
  configFile: false,
  preview: { host: "127.0.0.1", port: 4174, strictPort: true },
  plugins: [{
    name: "local-layout-previews",
    configurePreviewServer({ middlewares }) {
      middlewares.use(async (req, res, next) => {
        const asset = files[req.url];
        if (!asset) return next();
        try {
          const body = await readFile(new URL("../artifacts/" + asset[0], import.meta.url));
          res.setHeader("Content-Type", asset[1] + "; charset=utf-8");
          res.end(body);
        } catch (error) { next(error); }
      });
    }
  }]
});
server.printUrls();
