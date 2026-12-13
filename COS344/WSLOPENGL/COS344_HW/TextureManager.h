#ifndef TEXTURE_MANAGER_H
#define TEXTURE_MANAGER_H

#include <string>
#include <unordered_map>
#include <memory>
#include "Texture.h"

class TextureManager {
private:
    // Static instance for singleton pattern
    static std::unique_ptr<TextureManager> instance;
    
    // Cache of loaded textures, keyed by file path
    std::unordered_map<std::string, std::shared_ptr<Texture>> textureCache;
    
    // Private constructor for singleton
    TextureManager() = default;

public:
    // Delete copy constructor and assignment operator
    TextureManager(const TextureManager&) = delete;
    TextureManager& operator=(const TextureManager&) = delete;
    
    // Get the singleton instance
    static TextureManager& getInstance();
    
    // Get or load a texture (returns shared_ptr for safe sharing)
    std::shared_ptr<Texture> getTexture(const std::string& path);
    
    // Clear all cached textures (useful for cleanup)
    void clearCache();
    
    // Get cache statistics
    size_t getCacheSize() const { return textureCache.size(); }
    
    // Check if a texture is already cached
    bool isTextureCached(const std::string& path) const;
};

#endif // TEXTURE_MANAGER_H
