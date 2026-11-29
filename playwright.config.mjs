import {defineConfig} from '@playwright/test';
export default defineConfig({forbidOnly:true,testDir:'./tests/browser',testMatch:'*.spec.mjs',workers:1,fullyParallel:false,retries:0,timeout:45000,expect:{timeout:7000},reporter:[['list'],['json',{outputFile:process.env.SV_QA_BROWSER_REPORT||'artifacts/browser/results.json'}]],outputDir:process.env.SV_QA_BROWSER_OUTPUT||'artifacts/browser/output'});
