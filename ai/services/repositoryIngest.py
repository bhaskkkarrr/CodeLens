from pathlib import Path
import subprocess
import shutil
import os
import stat
from langchain_core.documents import Document
from langchain_text_splitters import RecursiveCharacterTextSplitter
from langchain_chroma import Chroma
from utils.ai_resources import get_embedding_model

SUPPORTED_EXTENSIONS = {
    ".js",
    ".jsx",
    ".ts",
    ".tsx",
    ".py",
    ".java",
    ".html",
    ".css",
    ".md",
    ".mdx",
    ".json",
}
IGNORED_DIRECTORIES = {
    ".git",
    "node_modules",
    "dist",
    "build",
    ".venv",
    "__pycache__",
    "coverage",
    "pacha",
}


def handle_remove_error(func, path, exc_info):
    os.chmod(path, stat.S_IWRITE | stat.S_IREAD)
    func(path)


async def clone_repo(repo_id, user_id, repo_url):
    repo_path = (
        Path("runtime_data") / "cloned_repositories" / str(user_id) / str(repo_id)
    )

    try:
        print("Repository path:", repo_path)

        if repo_path.exists():
            print("Removing old repository...")

            shutil.rmtree(repo_path, onerror=handle_remove_error)

        repo_path.parent.mkdir(parents=True, exist_ok=True)

        print("Starting Git clone...")

        subprocess.run(
            ["git", "clone", "--depth", "1", repo_url, str(repo_path)],
            check=True,
            capture_output=True,
            text=True,
        )

        print("Repository cloned to:", repo_path)

        return {"success": True, "repo_path": repo_path}

    except subprocess.CalledProcessError as e:
        print("GIT CLONE ERROR:", e.stderr)
        return {"success": False, "message": e.stderr}

    except Exception as e:
        import traceback

        traceback.print_exc()

        return {"success": False, "message": str(e)}


async def scan_file(root, repo_id, user_id):
    documents = []
    for file_path in root.rglob("*"):

        if not file_path.is_file():
            continue

        if any(ignored in file_path.parts for ignored in IGNORED_DIRECTORIES):
            continue

        if file_path.suffix not in SUPPORTED_EXTENSIONS:
            continue

        try:
            MAX_FILE_SIZE = 1 * 1024 * 1024

            if file_path.stat().st_size > MAX_FILE_SIZE:
                continue

            content = file_path.read_text(encoding="utf-8")

            relative_path = file_path.relative_to(root)
            print("file name:", file_path.name)
            documents.append(
                Document(
                    page_content=f"""
                        FILE: {relative_path}
                        {content}
                        """,
                    metadata={
                        "file_path": str(relative_path),
                        "file_name": file_path.name,
                        "extension": file_path.suffix,
                        "repository_id": str(repo_id),
                        "user_id": str(user_id),
                    },
                )
            )

        except UnicodeDecodeError:
            continue

    print(f"Loaded {len(documents)} files")
    if not documents:
        return {"success": False, "message": "No supported files found in repository"}
    return {"success": True, "documents": documents}


def generate_chunks(documents):
    splitter = RecursiveCharacterTextSplitter(chunk_size=2000, chunk_overlap=200)
    chunks = splitter.split_documents(documents)

    print(f"Chunks: {len(chunks)}")
    return {"success": True, "chunks": chunks}


async def generate_embeddings(user_id, repo_id, chunks):
    try:
        print("Initializing embedding model...")

        embedding_model = get_embedding_model()

        print("Embedding model initialized")
        print("Total chunks:", len(chunks))

        vector_db_path = f"vector_db/{user_id}/{repo_id}"

        print("Vector DB path:", vector_db_path)
        print("Starting Chroma insertion...")

        vector_db = Chroma.from_documents(
            documents=chunks,
            embedding=embedding_model,
            persist_directory=vector_db_path,
        )

        print("Chroma insertion completed")

        return {"success": True, "message": "Repository indexed successfully"}

    except Exception as e:
        import traceback

        traceback.print_exc()

        return {"success": False, "message": str(e)}
