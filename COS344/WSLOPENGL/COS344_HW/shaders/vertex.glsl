#version 330 core
layout(location=0) in vec3 vertexPos;
layout(location=1) in vec4 vertexCol;
layout(location=2) in vec3 vertexNormal; 
layout(location=3) in vec2 texCoord; // Add texture coordinates

out vec4 fragmentCol;
out vec3 crntPos;
out vec3 fragNormal;
out vec4 fragPosLightSpace; // For shadow mapping
out vec2 TexCoord; // Pass texture coordinates to fragment shader

uniform mat4 MVP;
uniform mat4 model;
uniform mat4 lightSpaceMatrix; // For shadow mapping

void main()
{
    gl_Position = MVP * vec4(vertexPos, 1.0);
    fragmentCol = vertexCol;
    crntPos = vec3(model * vec4(vertexPos, 1.0));
    fragNormal = mat3(transpose(inverse(model))) * vertexNormal;
    TexCoord = texCoord; // Pass texture coordinates
    
    // Calculate fragment position in light space for shadow mapping
    fragPosLightSpace = lightSpaceMatrix * model * vec4(vertexPos, 1.0);
}
