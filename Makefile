.PHONY: serve clean icons

PORT ?= 8080

serve:
	@echo "Serving Taipan! at http://localhost:$(PORT)"
	python3 -m http.server $(PORT)

icons:
	python3 scripts/gen_icons.py

clean:
	rm -f icons/icon-192.png icons/icon-512.png icons/apple-touch-icon.png
