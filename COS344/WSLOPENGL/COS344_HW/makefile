CXX = g++
CXXFLAGS = -g -Wall -std=c++17
LDFLAGS = -lglfw -pthread -lGLEW -ldl -lGL -lassimp

files = Camera.cpp Drone.cpp Polyhedrons.cpp Scene.cpp VAO.cpp VBO.cpp shader.cpp glad.c ModelLoader.cpp Texture.cpp TextureManager.cpp

main: $(files) main.cpp
	$(CXX) $(CXXFLAGS) $(files) main.cpp $(LDFLAGS) -o main

clean:
	rm -f *.o main

run:
	./main

all:
	make clean
	make
	make run