const { spawn, exec } = require('child_process');
const { promisify } = require('util');
const execAsync = promisify(exec);

class ZrokService {
  constructor() {
    this.tunnelProcess = null;
    this.publicUrl = null;
    this.isRunning = false;
  }

  /**
   * Check if zrok is installed
   */
  async isInstalled() {
    try {
      await execAsync('zrok --version');
      return true;
    } catch (error) {
      return false;
    }
  }

  /**
   * Check if zrok is authenticated
   */
  async isAuthenticated() {
    try {
      const { stdout } = await execAsync('zrok identity');
      return stdout && stdout.trim().length > 0;
    } catch (error) {
      return false;
    }
  }

  /**
   * Start zrok tunnel and get public URL
   * @param {number} localPort - Local port to tunnel
   * @param {string} shareMode - Share mode: 'public' or 'private'
   * @returns {Promise<string>} Public URL
   */
  async startTunnel(localPort = 3000, shareMode = 'public') {
    if (this.isRunning) {
      console.log('Zrok tunnel is already running');
      return this.publicUrl;
    }

    // Check if zrok is installed
    const installed = await this.isInstalled();
    if (!installed) {
      throw new Error('Zrok is not installed. Please install zrok first: https://zrok.io');
    }

    // Check if authenticated
    const authenticated = await this.isAuthenticated();
    if (!authenticated) {
      throw new Error('Zrok is not authenticated. Please run: zrok enable');
    }

    return new Promise((resolve, reject) => {
      const command = shareMode === 'public' ? 'share' : 'reserve';
      const args = [command, 'public', `http://localhost:${localPort}`];
      
      console.log(`Starting zrok tunnel: zrok ${args.join(' ')}`);
      
      this.tunnelProcess = spawn('zrok', args, {
        stdio: ['ignore', 'pipe', 'pipe'],
        shell: true
      });

      let output = '';
      let errorOutput = '';

      this.tunnelProcess.stdout.on('data', (data) => {
        const text = data.toString();
        output += text;
        console.log(`[zrok] ${text.trim()}`);
        
        // Try to extract public URL from output
        const urlMatch = text.match(/https?:\/\/[^\s]+/);
        if (urlMatch && !this.publicUrl) {
          this.publicUrl = urlMatch[0].trim();
          this.isRunning = true;
          console.log(`✓ Zrok tunnel established: ${this.publicUrl}`);
          resolve(this.publicUrl);
        }
      });

      this.tunnelProcess.stderr.on('data', (data) => {
        const text = data.toString();
        errorOutput += text;
        console.error(`[zrok error] ${text.trim()}`);
      });

      this.tunnelProcess.on('error', (error) => {
        console.error('Failed to start zrok tunnel:', error);
        reject(error);
      });

      this.tunnelProcess.on('exit', (code) => {
        if (code !== 0 && !this.isRunning) {
          reject(new Error(`Zrok tunnel exited with code ${code}: ${errorOutput}`));
        } else if (code !== 0) {
          console.warn(`Zrok tunnel exited with code ${code}`);
          this.isRunning = false;
          this.publicUrl = null;
        }
      });

      // Timeout after 10 seconds if no URL is found
      setTimeout(() => {
        if (!this.publicUrl) {
          // Try to parse URL from output
          const urlMatch = output.match(/https?:\/\/[^\s]+/);
          if (urlMatch) {
            this.publicUrl = urlMatch[0].trim();
            this.isRunning = true;
            console.log(`✓ Zrok tunnel established (from output): ${this.publicUrl}`);
            resolve(this.publicUrl);
          } else {
            reject(new Error('Failed to get public URL from zrok. Output: ' + output));
          }
        }
      }, 10000);
    });
  }

  /**
   * Stop zrok tunnel
   */
  async stopTunnel() {
    if (this.tunnelProcess) {
      this.tunnelProcess.kill();
      this.tunnelProcess = null;
      this.isRunning = false;
      this.publicUrl = null;
      console.log('Zrok tunnel stopped');
    }
  }

  /**
   * Get current public URL
   */
  getPublicUrl() {
    return this.publicUrl;
  }

  /**
   * Check if tunnel is running
   */
  getIsRunning() {
    return this.isRunning;
  }
}

module.exports = new ZrokService();

