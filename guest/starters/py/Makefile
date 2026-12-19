.PHONY: all test run
all:
	python3 -m py_compile main.py test_main.py
test: all
	python3 -m unittest -v
run: all
	python3 main.py
