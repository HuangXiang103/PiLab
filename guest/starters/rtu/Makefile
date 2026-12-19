.PHONY: all run test
all:
	python3 -m py_compile meter.py test_meter.py
test: all
	python3 -m unittest -v
	@echo 'PASS Modbus RTU'
run: all
	python3 meter.py
