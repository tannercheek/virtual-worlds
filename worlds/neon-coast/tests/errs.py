"""Load the page, give it a few seconds, and report every error and warning. Exits 1 if there are any."""
import sys
from harness import open_page
from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    b, page, errs, dt = open_page(p)
    page.wait_for_timeout(8000)
    print('city:', page.evaluate('typeof window.__city'))
    print(f'{len(errs)} errors or warnings', *errs[:30], sep='\n')
    b.close()
sys.exit(1 if errs else 0)
