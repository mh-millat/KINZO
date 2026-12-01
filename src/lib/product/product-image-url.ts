export function isValidProductImageUrl(imageUrl: string, publicId?: string): boolean {
  if (typeof imageUrl !== "string" || imageUrl.length > 2048) return false;

  try {
    const url = new URL(imageUrl);

    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.port ||
      url.hash
    ) return false;

    const extension = /\.(?:jpe?g|png|webp)$/i;

    if (publicId) {
      return (
        url.hostname === "res.cloudinary.com" &&
        /^\/[^/]+\/image\/upload\//.test(url.pathname) &&
        publicId.startsWith("kinzo/products/") &&
        !publicId.includes("..") &&
        publicId.length <= 500
      );
    }

    return ["i.ibb.co", "i.ibb.co.com"].includes(url.hostname) && extension.test(url.pathname);
  } catch {
    return false;
  }
}
