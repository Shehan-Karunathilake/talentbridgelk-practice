export function learningResource(skill, resource) {
  return resource?.url?.startsWith("https://") ? { url: resource.url, label: "Learning resource" } : { url: "https://www.google.com/search?q=" + encodeURIComponent(skill + " official documentation tutorial"), label: "Search learning resources" };
}
