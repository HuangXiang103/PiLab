.PHONY: all test run clean
all:
	cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=RelWithDebInfo
	cmake --build build -j2
test: all
	ctest --test-dir build --output-on-failure
	@echo 'PASS differential drive'
run: all
	./build/drive 0.35 0.8
clean:
	cmake --build build --target clean
