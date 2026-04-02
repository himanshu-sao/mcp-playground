use log::info;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::env;
use std::fs::{self, OpenOptions};
use std::io::{BufRead, BufReader, Read, Write};
use std::path::PathBuf;
use std::process::{Child, Command, Stdio};
use std::sync::Mutex;
use tauri::State;

const LOG_FILE_MAX_SIZE: u64 = 5 * 1024 * 1024;
const LOG_FILE_NAME: &str = "mcp_server.log";
const APP_VERSION: &str = "1.0.0";

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct AppSettings {
    pub selected_model: String,
    pub temperature: f64,
    pub top_p: f64,
    pub system_prompt: String,
    pub theme: String,
}

impl Default for AppSettings {
    fn default() -> Self {
        Self {
            selected_model: "llama2".to_string(),
            temperature: 0.7,
            top_p: 1.0,
            system_prompt: String::new(),
            theme: "system".to_string(),
        }
    }
}

#[derive(Debug, Serialize, Deserialize)]
pub struct McpStatus {
    pub running: bool,
    pub pid: Option<u32>,
    pub url: String,
    pub crashed: bool,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct LogLines {
    pub lines: Vec<String>,
    pub total_lines: usize,
}

pub struct AppState {
    mcp_child: Mutex<Option<Child>>,
    mcp_pid: Mutex<Option<u32>>,
    settings: Mutex<AppSettings>,
    log_file_path: Mutex<Option<PathBuf>>,
}

impl Default for AppState {
    fn default() -> Self {
        Self {
            mcp_child: Mutex::new(None),
            mcp_pid: Mutex::new(None),
            settings: Mutex::new(AppSettings::default()),
            log_file_path: Mutex::new(None),
        }
    }
}

fn get_app_data_dir() -> PathBuf {
    dirs::data_local_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("mcp-playground")
}

fn ensure_app_data_dir() -> Result<PathBuf, String> {
    let dir = get_app_data_dir();
    if !dir.exists() {
        fs::create_dir_all(&dir).map_err(|e| format!("Failed to create app data dir: {}", e))?;
    }
    Ok(dir)
}

fn get_log_file_path() -> Result<PathBuf, String> {
    let dir = ensure_app_data_dir()?;
    Ok(dir.join(LOG_FILE_NAME))
}

fn rotate_log_if_needed(path: &PathBuf) -> Result<(), String> {
    if path.exists() {
        let metadata = fs::metadata(path).map_err(|e| format!("Failed to get log file metadata: {}", e))?;
        if metadata.len() > LOG_FILE_MAX_SIZE {
            let backup_path = path.with_extension("log.old");
            let _ = fs::remove_file(&backup_path);
            fs::rename(path, &backup_path)
                .map_err(|e| format!("Failed to rotate log file: {}", e))?;
        }
    }
    Ok(())
}

fn append_to_log(path: &PathBuf, content: &str) -> Result<(), String> {
    rotate_log_if_needed(path)?;
    let mut file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(path)
        .map_err(|e| format!("Failed to open log file: {}", e))?;
    file.write_all(content.as_bytes())
        .map_err(|e| format!("Failed to write to log file: {}", e))?;
    Ok(())
}

#[tauri::command]
fn get_settings(state: State<AppState>) -> Result<AppSettings, String> {
    let settings = state.settings.lock().map_err(|e| format!("Lock error: {}", e))?;
    Ok(settings.clone())
}

#[tauri::command]
fn save_settings(state: State<AppState>, settings: AppSettings) -> Result<(), String> {
    let dir = ensure_app_data_dir()?;
    let settings_path = dir.join("settings.json");
    let json = serde_json::to_string_pretty(&settings)
        .map_err(|e| format!("Failed to serialize settings: {}", e))?;
    fs::write(&settings_path, json).map_err(|e| format!("Failed to write settings: {}", e))?;
    let mut state_settings = state.settings.lock().map_err(|e| format!("Lock error: {}", e))?;
    *state_settings = settings;
    info!("Settings saved successfully");
    Ok(())
}

#[tauri::command]
fn load_settings(state: State<AppState>) -> Result<AppSettings, String> {
    let dir = ensure_app_data_dir()?;
    let settings_path = dir.join("settings.json");
    if settings_path.exists() {
        let mut file = fs::File::open(&settings_path)
            .map_err(|e| format!("Failed to open settings file: {}", e))?;
        let mut contents = String::new();
        file.read_to_string(&mut contents)
            .map_err(|e| format!("Failed to read settings file: {}", e))?;
        let loaded_settings: AppSettings = serde_json::from_str(&contents)
            .map_err(|e| format!("Failed to parse settings: {}", e))?;
        let mut state_settings = state.settings.lock().map_err(|e| format!("Lock error: {}", e))?;
        *state_settings = loaded_settings.clone();
        Ok(loaded_settings)
    } else {
        Ok(AppSettings::default())
    }
}

#[tauri::command]
async fn install_mcp() -> Result<String, String> {
    info!("Starting MCP installation...");
    let temp_dir = std::env::temp_dir();
    let mcp_src_path = temp_dir.join("mcp-src");
    let log_path = get_log_file_path()?;
    
    if mcp_src_path.exists() {
        fs::remove_dir_all(&mcp_src_path)
            .map_err(|e| format!("Failed to clean temp dir: {}", e))?;
    }

    append_to_log(&log_path, &format!("\n=== MCP Installation started at {} ===\n", chrono::Local::now().format("%Y-%m-%d %H:%M:%S")))?;
    
    let clone_output = Command::new("git")
        .args(["clone", "https://github.com/ollama/mcp", mcp_src_path.to_str().unwrap()])
        .output()
        .map_err(|e| format!("Failed to clone repo: {}", e))?;
    
    if !clone_output.status.success() {
        let stderr = String::from_utf8_lossy(&clone_output.stderr);
        append_to_log(&log_path, &format!("Git clone failed: {}\n", stderr))?;
        return Err(format!("Git clone failed: {}", stderr));
    }
    append_to_log(&log_path, "Git clone completed\n")?;

    let build_output = Command::new("cargo")
        .current_dir(&mcp_src_path)
        .args(["build", "--release"])
        .output()
        .map_err(|e| format!("Failed to run cargo build: {}", e))?;
    
    if !build_output.status.success() {
        let stderr = String::from_utf8_lossy(&build_output.stderr);
        append_to_log(&log_path, &format!("Cargo build failed: {}\n", stderr))?;
        fs::remove_dir_all(&mcp_src_path).ok();
        return Err(format!("Cargo build failed: {}\nTrying Go build...", stderr));
    }
    append_to_log(&log_path, "Cargo build completed\n")?;

    let binary_path = mcp_src_path.join("target/release/mcp");
    if !binary_path.exists() {
        append_to_log(&log_path, "Cargo binary not found, trying Go build...\n")?;
        let go_build = Command::new("go")
            .current_dir(&mcp_src_path)
            .args(["build", "-o", "mcp"])
            .output();
        
        if let Ok(go_output) = go_build {
            if go_output.status.success() {
                append_to_log(&log_path, "Go build completed\n")?;
            }
        }
    }

    let app_dir = std::env::current_exe()
        .map_err(|e| format!("Failed to get exe path: {}", e))?
        .parent()
        .ok_or("Failed to get exe parent dir")?
        .to_path_buf();
    
    let dest_binary = if cfg!(target_os = "windows") {
        app_dir.join("mcp.exe")
    } else {
        app_dir.join("mcp")
    };

    let source_binary = mcp_src_path.join("target/release/mcp");
    let source_binary_alt = mcp_src_path.join("mcp");
    
    let final_source = if source_binary.exists() {
        &source_binary
    } else {
        &source_binary_alt
    };

    if final_source.exists() {
        fs::copy(final_source, &dest_binary)
            .map_err(|e| format!("Failed to copy binary: {}", e))?;
        #[cfg(unix)]
        {
            use std::os::unix::fs::PermissionsExt;
            let mut perms = fs::metadata(&dest_binary)
                .map_err(|e| format!("Failed to get permissions: {}", e))?
                .permissions();
            perms.set_mode(0o755);
            fs::set_permissions(&dest_binary, perms)
                .map_err(|e| format!("Failed to set permissions: {}", e))?;
        }
    } else {
        fs::remove_dir_all(&mcp_src_path).ok();
        return Err("MCP binary not found after build".to_string());
    }

    fs::remove_dir_all(&mcp_src_path).ok();
    append_to_log(&log_path, &format!("MCP installed successfully to {:?}\n", dest_binary))?;
    info!("MCP installation completed");
    Ok(format!("MCP installed to {:?}", dest_binary))
}

#[tauri::command]
async fn start_mcp(state: State<'_, AppState>, extra_env_vars: HashMap<String, String>, mcp_config: Option<McpConfig>) -> Result<u32, String> {
    let log_path = get_log_file_path()?;
    *state.log_file_path.lock().map_err(|e| format!("Lock error: {}", e))? = Some(log_path.clone());
    
    append_to_log(&log_path, &format!("\n=== MCP Server starting at {} ===\n", chrono::Local::now().format("%Y-%m-%d %H:%M:%S")))?;

    let mut child_guard = state.mcp_child.lock().map_err(|e| format!("Lock error: {}", e))?;
    if child_guard.is_some() {
        return Err("MCP is already running".to_string());
    }

    let mut env_vars: HashMap<String, String> = env::vars().collect();
    for (key, value) in extra_env_vars {
        env_vars.insert(key, value);
    }

    let log_file = OpenOptions::new()
        .create(true)
        .append(true)
        .open(&log_path)
        .map_err(|e| format!("Failed to open log file: {}", e))?;

    let (command, args) = if let Some(config) = mcp_config {
        if config.mcp_servers.is_empty() {
            return Err("No MCP servers configured".to_string());
        }
        let first_server = config.mcp_servers.values().next().ok_or("No servers in config")?;
        let server_env = first_server.env.as_ref();
        if let Some(env) = server_env {
            for (key, value) in env {
                env_vars.insert(key.clone(), value.clone());
            }
        }
        (first_server.command.clone(), first_server.args.clone())
    } else {
        let app_dir = std::env::current_exe()
            .map_err(|e| format!("Failed to get exe path: {}", e))?
            .parent()
            .ok_or("Failed to get exe parent dir")?
            .to_path_buf();
        
        let mcp_binary = if cfg!(target_os = "windows") {
            app_dir.join("mcp.exe")
        } else {
            app_dir.join("mcp")
        };

        if !mcp_binary.exists() {
            return Err("MCP binary not found. Please configure MCP server in settings.".to_string());
        }
        (mcp_binary.to_string_lossy().to_string(), vec!["-port".to_string(), "8080".to_string()])
    };

    append_to_log(&log_path, &format!("Starting: {} {:?}\n", command, args))?;

    let child = Command::new(&command)
        .args(&args)
        .envs(&env_vars)
        .stdout(Stdio::from(log_file.try_clone().map_err(|e| format!("Clone error: {}", e))?))
        .stderr(Stdio::from(log_file))
        .spawn()
        .map_err(|e| format!("Failed to start MCP: {}", e))?;

    let pid = child.id();
    *child_guard = Some(child);
    *state.mcp_pid.lock().map_err(|e| format!("Lock error: {}", e))? = Some(pid);
    
    append_to_log(&log_path, &format!("MCP started with PID: {}\n", pid))?;
    info!("MCP started with PID: {}", pid);
    Ok(pid)
}

#[tauri::command]
fn stop_mcp(state: State<AppState>) -> Result<(), String> {
    let mut child_guard = state.mcp_child.lock().map_err(|e| format!("Lock error: {}", e))?;
    
    if let Some(ref mut child) = *child_guard {
        info!("Stopping MCP process...");
        child.kill().map_err(|e| format!("Failed to kill MCP: {}", e))?;
        child.wait().map_err(|e| format!("Failed to wait for MCP: {}", e))?;
        
        if let Some(log_path) = state.log_file_path.lock().map_err(|e| format!("Lock error: {}", e))?.clone() {
            append_to_log(&log_path, &format!("\n=== MCP Server stopped at {} ===\n", chrono::Local::now().format("%Y-%m-%d %H:%M:%S"))).ok();
        }
    }
    
    *child_guard = None;
    *state.mcp_pid.lock().map_err(|e| format!("Lock error: {}", e))? = None;
    info!("MCP stopped");
    Ok(())
}

#[tauri::command]
fn get_mcp_status(state: State<AppState>) -> Result<McpStatus, String> {
    let pid_lock = state.mcp_pid.lock().map_err(|e| format!("Lock error: {}", e))?;
    let mut child_guard = state.mcp_child.lock().map_err(|e| format!("Lock error: {}", e))?;
    
    let pid = *pid_lock;
    let running = child_guard.is_some();
    
    let crashed = if running {
        if let Some(ref mut child) = *child_guard {
            child.try_wait().ok().flatten().map(|e| e.success()).unwrap_or(false)
        } else {
            false
        }
    } else {
        false
    };

    Ok(McpStatus {
        running,
        pid,
        url: if running { "http://localhost:8080".to_string() } else { String::new() },
        crashed,
    })
}

#[tauri::command]
fn get_mcp_log_lines(offset: usize, limit: usize) -> Result<LogLines, String> {
    let log_path = get_log_file_path()?;
    if !log_path.exists() {
        return Ok(LogLines { lines: vec![], total_lines: 0 });
    }

    let file = fs::File::open(&log_path)
        .map_err(|e| format!("Failed to open log file: {}", e))?;
    let reader = BufReader::new(file);
    
    let all_lines: Vec<String> = reader
        .lines()
        .filter_map(|l| l.ok())
        .collect();
    
    let total_lines = all_lines.len();
    let start = offset.saturating_sub(total_lines);
    let end = (start + limit).min(total_lines);
    
    let requested_lines: Vec<String> = if start < total_lines {
        all_lines[start..end].to_vec()
    } else {
        vec![]
    };

    Ok(LogLines {
        lines: requested_lines,
        total_lines,
    })
}

#[tauri::command]
fn check_env_var(name: String) -> Option<String> {
    env::var(&name).ok()
}

#[tauri::command]
fn has_ollama_cloud_key() -> bool {
    let has_key = env::var("OLLAMA_API_KEY").is_ok();
    info!("has_ollama_cloud_key: {}", has_key);
    if let Ok(key) = env::var("OLLAMA_API_KEY") {
        info!("OLLAMA_API_KEY value present, length: {}", key.len());
    }
    has_key
}

#[tauri::command]
fn get_ollama_cloud_key() -> Option<String> {
    let key = env::var("OLLAMA_API_KEY").ok();
    info!("get_ollama_cloud_key: returning key: {}", key.is_some());
    key
}

#[derive(Debug, Serialize, Deserialize, Clone)]
pub struct McpServerConfig {
    pub command: String,
    pub args: Vec<String>,
    pub env: Option<HashMap<String, String>>,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct McpConfig {
    pub mcp_servers: HashMap<String, McpServerConfig>,
}

impl Default for McpConfig {
    fn default() -> Self {
        Self {
            mcp_servers: HashMap::new(),
        }
    }
}

#[tauri::command]
fn save_mcp_config(config: McpConfig) -> Result<(), String> {
    let dir = ensure_app_data_dir()?;
    let config_path = dir.join("mcp_config.json");
    let json = serde_json::to_string_pretty(&config)
        .map_err(|e| format!("Failed to serialize MCP config: {}", e))?;
    fs::write(&config_path, json).map_err(|e| format!("Failed to write MCP config: {}", e))?;
    info!("MCP config saved successfully");
    Ok(())
}

#[tauri::command]
fn load_mcp_config() -> Result<McpConfig, String> {
    let dir = ensure_app_data_dir()?;
    let config_path = dir.join("mcp_config.json");
    if config_path.exists() {
        let contents = fs::read_to_string(&config_path)
            .map_err(|e| format!("Failed to read MCP config: {}", e))?;
        let config: McpConfig = serde_json::from_str(&contents)
            .map_err(|e| format!("Failed to parse MCP config: {}", e))?;
        Ok(config)
    } else {
        Ok(McpConfig::default())
    }
}

#[tauri::command]
fn get_sample_mcp_config() -> String {
    let sample = McpConfig {
        mcp_servers: {
            let mut servers = HashMap::new();
            servers.insert(
                "ollama".to_string(),
                McpServerConfig {
                    command: "npx".to_string(),
                    args: vec!["-y".to_string(), "@modelcontextprotocol/server-ollama".to_string()],
                    env: Some({
                        let mut env = HashMap::new();
                        env.insert("OLLAMA_HOST".to_string(), "http://localhost:11434".to_string());
                        env
                    }),
                },
            );
            servers.insert(
                "filesystem".to_string(),
                McpServerConfig {
                    command: "npx".to_string(),
                    args: vec!["-y".to_string(), "@modelcontextprotocol/server-filesystem".to_string(), "/Users/username/projects".to_string()],
                    env: None,
                },
            );
            servers.insert(
                "brave-search".to_string(),
                McpServerConfig {
                    command: "npx".to_string(),
                    args: vec!["-y".to_string(), "@modelcontextprotocol/server-brave-search".to_string()],
                    env: Some({
                        let mut env = HashMap::new();
                        env.insert("BRAVE_API_KEY".to_string(), "your-api-key-here".to_string());
                        env
                    }),
                },
            );
            servers
        },
    };
    serde_json::to_string_pretty(&sample).unwrap_or_default()
}

#[tauri::command]
fn get_app_version() -> String {
    APP_VERSION.to_string()
}

#[tauri::command]
async fn save_conversation(path: String, messages: Vec<serde_json::Value>) -> Result<(), String> {
    let json = serde_json::to_string_pretty(&messages)
        .map_err(|e| format!("Failed to serialize: {}", e))?;
    fs::write(&path, json).map_err(|e| format!("Failed to write file: {}", e))?;
    Ok(())
}

#[tauri::command]
async fn load_conversation(path: String) -> Result<Vec<serde_json::Value>, String> {
    let contents = fs::read_to_string(&path)
        .map_err(|e| format!("Failed to read file: {}", e))?;
    let messages: Vec<serde_json::Value> = serde_json::from_str(&contents)
        .map_err(|e| format!("Failed to parse JSON: {}", e))?;
    Ok(messages)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    env_logger::Builder::from_env(env_logger::Env::default().default_filter_or("info"))
        .init();
    
    info!("Starting MCP Playground application");
    
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_os::init())
        .plugin(tauri_plugin_process::init())
        .plugin(tauri_plugin_shell::init())
        .manage(AppState::default())
        .invoke_handler(tauri::generate_handler![
            get_settings,
            save_settings,
            load_settings,
            install_mcp,
            start_mcp,
            stop_mcp,
            get_mcp_status,
            get_mcp_log_lines,
            check_env_var,
            has_ollama_cloud_key,
            get_ollama_cloud_key,
            get_app_version,
            save_conversation,
            load_conversation,
            save_mcp_config,
            load_mcp_config,
            get_sample_mcp_config,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
