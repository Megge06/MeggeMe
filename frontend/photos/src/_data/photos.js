const fs = require("fs");
const path = require("path");

function makeTitle(filename) {
  const name = filename.replace(/\.[^.]+$/, "");
  if (/^\d+$/.test(name)) return `Photo ${name}`;
  return name.charAt(0).toUpperCase() + name.slice(1);
}

module.exports = function () {
  const photosDir = path.join(__dirname, "../photos");
  // The photos come from the content repo at deploy time, so this folder may not exist locally
  if (!fs.existsSync(photosDir)) return [];
  const files = fs.readdirSync(photosDir);

  return files
    .filter((file) => /\.(jpg|jpeg|png|gif|webp)$/i.test(file))
    .sort((a, b) => b.localeCompare(a, undefined, { numeric: true }))
    .map((file) => ({
      filename: file,
      title: makeTitle(file),
      url: `/photos/${file}`,
    }));
};
