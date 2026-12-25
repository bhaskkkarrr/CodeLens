from fastapi import APIRouter, HTTPException
from models.models import RepositoryIngest
from services.repositoryIngest import (
    clone_repo,
    scan_file,
    generate_chunks,
    generate_embeddings,
)

repositoryRouter = APIRouter()


@repositoryRouter.post("/load")
async def load(req: RepositoryIngest):
    repo_url = req.repo_url
    repo_id = req.repo_id
    user_id = req.user_id
    job_id = req.job_id

    try:
        print("cloning...", repo_id, repo_url, user_id)
        clone_res = await clone_repo(repo_id, user_id, repo_url)
        if not clone_res["success"]:
            raise HTTPException(status_code=500, detail=clone_res["message"])

        print("Scanning...")
        root = clone_res["repo_path"]
        scan_res = await scan_file(root, repo_id, user_id)
        if not scan_res["success"]:
            raise HTTPException(status_code=400, detail=scan_res["message"])

        documents = scan_res["documents"]
        chunk_res = generate_chunks(documents)
        if not chunk_res["success"]:
            raise HTTPException(status_code=500, detail=chunk_res["message"])

        chunks = chunk_res["chunks"]
        embedding_res = await generate_embeddings(user_id, repo_id, chunks)
        if not embedding_res["success"]:
            raise HTTPException(status_code=500, detail=embedding_res["message"])
        return embedding_res

    except HTTPException:
        raise

    except Exception as error:
        raise HTTPException(
            status_code=500, detail="Repository ingestion failed"
        ) from error
