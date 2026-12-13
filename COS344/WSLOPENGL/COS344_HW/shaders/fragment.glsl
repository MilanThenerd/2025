#version 330 core

in vec4 fragmentCol;
in vec3 crntPos;
in vec3 fragNormal;
in vec4 fragPosLightSpace; // For shadow mapping
in vec2 TexCoord; // Texture coordinates from vertex shader
out vec4 fragColor;

// Spotlight parameters
uniform vec4 lightColor;
uniform vec3 lightPos;
uniform bool lightEnabled;
uniform vec3 lightDirection;
uniform vec3 camPos;
uniform int isOpaque;

// Directional sunlight parameters
uniform vec3 sunDirection;
uniform vec4 sunColor;
uniform bool sunEnabled;

// Day/Night ambient lighting
uniform vec3 ambientColor;

// Shadow mapping
uniform sampler2D shadowMap;
uniform bool shadowsEnabled;

// Texture sampling
uniform sampler2D diffuseTexture;
uniform bool useTexture;

vec4 spotLight(vec4 baseColor) {
    float outerCone = 0.90f;
    float innerCone = 0.95f;

    // Use the interpolated normal from the vertex shader
    vec3 normal = normalize(fragNormal);
    vec3 lightVec = lightPos - crntPos;
    float dist = length(lightVec);
    vec3 lightDir = normalize(lightVec);

    // Distance attenuation (inverse square with a small constant to avoid division by zero)
    float attenuation = 1.0 / (1.0 + 0.1 * dist + 0.01 * dist * dist);

    // Diffuse lighting
    float diffuse = max(dot(normal, lightDir), 0.0);

    // Specular lighting
    float specularStrength = 0.5;
    vec3 viewDir = normalize(camPos - crntPos);
    vec3 reflectDir = reflect(-lightDir, normal);
    float spec = pow(max(dot(viewDir, reflectDir), 0.0), 16) * specularStrength;

    // Spotlight cone intensity
    float angle = dot(normalize(lightDirection), -lightDir);
    float intensity = clamp((angle - outerCone) / (innerCone - outerCone), 0.0, 1.0);

    // Combine with distance attenuation
    vec3 lightEffect = (diffuse + spec) * intensity * attenuation * lightColor.rgb;

    // Ambient lighting (applied everywhere)
    float ambient = 0.4;
    vec3 base = baseColor.rgb * ambient;

    return vec4(base + lightEffect * baseColor.rgb, baseColor.a);
}

vec4 directionalLight(vec4 baseColor) {
    // Use the interpolated normal from the vertex shader
    vec3 normal = normalize(fragNormal);
    
    // Directional light comes from a specific direction (not a position)
    vec3 lightDir = normalize(-sunDirection); // Negate to get direction towards the light
    
    // Diffuse lighting
    float diffuse = max(dot(normal, lightDir), 0.0);
    
    // Specular lighting
    float specularStrength = 0.3;
    vec3 viewDir = normalize(camPos - crntPos);
    vec3 reflectDir = reflect(-lightDir, normal);
    float spec = pow(max(dot(viewDir, reflectDir), 0.0), 8) * specularStrength;
    
    // Combine components
    vec3 lightEffect = (diffuse + spec) * sunColor.rgb;
    
    // Use dynamic ambient lighting based on day/night mode
    vec3 base = baseColor.rgb * ambientColor;
    
    return vec4(base + lightEffect * baseColor.rgb, baseColor.a);
}

float calculateShadow() {
    // Perspective divide
    vec3 projCoords = fragPosLightSpace.xyz / fragPosLightSpace.w;
    
    // Transform to [0,1] range
    projCoords = projCoords * 0.5 + 0.5;
    
    // Get closest depth value from light's perspective
    float closestDepth = texture(shadowMap, projCoords.xy).r; 
    
    // Get current depth value
    float currentDepth = projCoords.z;
    
    // Calculate slope-scaled bias to prevent shadow acne and self-shadowing
    vec3 normal = normalize(fragNormal);
    float dotNL = max(dot(normal, normalize(-sunDirection)), 0.0);
    float bias = max(0.005 * (1.0 - dotNL), 0.001); // Reduced bias for better close-object shadows
    float shadow = currentDepth - bias > closestDepth ? 1.0 : 0.0;
    
    // Keep shadows only within the light frustum
    if(projCoords.z > 1.0)
        shadow = 0.0;
        
    // PCF (Percentage Closer Filtering) with wider filter for softer shadows
    float shadowFactor = 0.0;
    vec2 texelSize = 1.0 / textureSize(shadowMap, 0);
    
    // Use a larger 5x5 PCF kernel for softer shadows
    for(int x = -2; x <= 2; ++x) {
        for(int y = -2; y <= 2; ++y) {
            float pcfDepth = texture(shadowMap, projCoords.xy + vec2(x, y) * texelSize).r; 
            shadowFactor += currentDepth - bias > pcfDepth ? 1.0 : 0.0;        
        }    
    }
    shadowFactor /= 25.0; // Average over the 5x5 samples
    
    return shadowFactor;
}

void main() 
{
    // Get base color from texture or vertex color
    vec4 baseColor;
    if (useTexture) {
        vec4 texColor = texture(diffuseTexture, TexCoord);
        baseColor = texColor * fragmentCol; // Multiply texture with vertex color for tinting
    } else {
        baseColor = fragmentCol; // Use vertex color directly when no texture
    }
    
    // Start with dynamic ambient lighting based on day/night mode
    vec3 base = baseColor.rgb;
    vec3 lit = base * ambientColor; // Use dynamic ambient color
    vec4 finalColor = vec4(lit, baseColor.a);

    // Calculate shadow factor
    float shadow = 0.0;
    if (shadowsEnabled) {
        shadow = calculateShadow();
    }
    
    // Add spotlight if enabled (attenuated by shadow)
    if (lightEnabled) {
        vec4 spotlightColor = spotLight(baseColor);
        // Ambient component uses dynamic ambient lighting and is not affected by shadows
        vec3 spotlightAmbientColor = ambientColor * baseColor.rgb;
        // Only diffuse and specular are affected by shadows
        vec3 spotlightDiffuseSpecular = spotlightColor.rgb - spotlightAmbientColor;
        
        finalColor.rgb = spotlightAmbientColor + spotlightDiffuseSpecular * (1.0 - shadow * 0.8);
    }
    
    // Add directional sunlight if enabled (attenuated by shadow)
    if (sunEnabled) {
        vec4 sunlight = directionalLight(baseColor);
        // Ambient component uses dynamic ambient lighting and is not affected by shadows
        vec3 sunAmbientColor = ambientColor * baseColor.rgb;
        // Only diffuse and specular are affected by shadows
        vec3 sunDiffuseSpecular = sunlight.rgb - sunAmbientColor;
        
        // Apply shadow attenuation to sun lighting
        finalColor.rgb += sunAmbientColor + sunDiffuseSpecular * (1.0 - shadow * 0.8) * 0.7;
    }
    
    fragColor = finalColor;
}
