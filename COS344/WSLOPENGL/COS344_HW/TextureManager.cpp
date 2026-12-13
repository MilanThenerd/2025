#include "TextureManager.h"
#include <iostream>

// Initialize static instance
std::unique_ptr<TextureManager> TextureManager::instance = nullptr;

TextureManager& TextureManager::getInstance() {
    if (!instance) {
        instance = std::unique_ptr<TextureManager>(new TextureManager());
    }
    return *instance;
}

std::shared_ptr<Texture> TextureManager::getTexture(const std::string& path) {
    // Check if texture is already in cache
    auto it = textureCache.find(path);
    if (it != textureCache.end()) {
        std::cout << "Using cached texture: " << path << std::endl;
        return it->second;
    }
    
    // Texture not in cache, load it
    std::cout << "Loading new texture: " << path << std::endl;
    auto texture = std::make_shared<Texture>();
    
    if (texture->loadFromFile(path)) {
        // Successfully loaded, add to cache
        textureCache[path] = texture;
        std::cout << "Texture cached. Total cached textures: " << textureCache.size() << std::endl;
        return texture;
    } else {
        // Failed to load
        std::cerr << "Failed to load texture: " << path << std::endl;
        return nullptr;
    }
}

void TextureManager::clearCache() {
    std::cout << "Clearing texture cache. Releasing " << textureCache.size() << " textures." << std::endl;
    textureCache.clear();
}

bool TextureManager::isTextureCached(const std::string& path) const {
    return textureCache.find(path) != textureCache.end();
}
